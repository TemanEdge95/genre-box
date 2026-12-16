# Genre Playlist Sorter — Design

Date: 2026-12-16

A Progressive Web App that reads one playlist from the connected library and copies each music track into every writable playlist whose description contains one of that track’s genre tags. The selected playlist is never modified. There is no server.

## Goal

Given a playlist the user selects, the app:

1. Reads its tracks and the user’s other playlists.
2. Resolves one or more genre tags per music track.
3. Shows a complete plan.
4. After one confirmation, creates any missing tagged playlists and adds each track to every matching destination.

A later scan of the same artists or the same artist group does not ask again.

## Locked decisions

- The app is a static PWA: React, TypeScript, Vite, a web manifest, and a service worker. It installs on desktop, Android, and iOS.
- Screens talk to app services. They do not import the library implementation or the genre-source implementation.
- A track may have several tags. It is copied to every writable playlist that contains any of those tags. A playlist that matches more than one tag receives the track once.
- A tag with no matching playlist produces one new private playlist.
- The user reviews the whole plan and confirms once. The library is unchanged before that confirmation.
- Tag memory stays on the device. Export and import move it. There is no sync account.
- An unfinished plan is stored on the device and can be resumed. Scanning and writing need a network connection.

## Architecture

The composition root (`src/main.tsx`) constructs the library implementation and the genre-source implementation and passes them into app services under `src/app/`. Screens talk only to those services and to the setup objects below.

| Unit | Responsibility |
| --- | --- |
| `src/library/types.ts` | Library types and `LibraryProvider` |
| `src/library/spotify/` | The only library implementation. See Spotify module. |
| `src/genres/types.ts` | `GenreSource` |
| `src/genres/lastfm/` | `artist.getTopTags`, filtering, weights |
| `src/tags/normalize.ts` | Canonical tags and description parsing |
| `src/tags/resolve.ts` | Artist, group, and track memory rules |
| `src/plan/build.ts` | Destinations, creates, skips |
| `src/plan/apply.ts` | Re-read on confirm, writes, retry |
| `src/memory/` | IndexedDB, export, import |
| `src/ui/` | Screens. No imports from a library or genre implementation |

Offline use covers saved memory and the unfinished plan. The service worker caches the app shell.

On iOS, library login opens in the browser and returns to `LibrarySetup.redirectUri`. The session is stored so the home-screen app can continue after that.

## Library boundary

```ts
interface LibraryAccount {
  providerId: string;
  providerLabel: string;
  userLabel: string;
}

interface PlaylistSummary {
  id: string;
  name: string;
  description: string;
  trackCount: number | null;
  canAddTracks: boolean;
}

interface ArtistRef {
  id: string;
  name: string;
}

type LibraryItemKind = "track" | "episode" | "local";

interface LibraryItem {
  id: string;
  name: string;
  artists: ArtistRef[];
  kind: LibraryItemKind;
}

interface LibraryProvider {
  readonly id: string;
  readonly label: string;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getItems(playlistId: string): Promise<LibraryItem[]>;
  createPlaylist(input: {
    name: string;
    description: string;
    isPublic: boolean;
  }): Promise<PlaylistSummary>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
}

interface LibrarySetup {
  label: string;
  redirectUri: string;
  getClientId(): string | null;
  setClientId(value: string): void;
}
```

`canAddTracks` is the only write permission the rest of the app sees. Playlists with it false can still be selected as a source. Disconnect clears the library session and keeps tag memory. Changing library setup credentials also clears the session.

`addTracks` accepts every id the plan passes. Paging, batching, and provider URIs stay inside the library implementation.

## Spotify module

Provider behavior for Spotify lives in this module. `LibraryProvider.label` and `LibrarySetup.label` are `Spotify`. No other file imports this module except the composition root.

The module uses Authorization Code with PKCE (S256) and no client secret. Scopes are `user-read-private`, `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-private`, and `playlist-modify-public`. The Client ID is the library setup field. Tokens stay on the device. The redirect URI is the app origin plus `/callback`.

`canAddTracks` is true for playlists the user owns and for collaborative playlists the user can change. `addTracks` sends ids in batches of 100.

The user registers their own Spotify application and keeps it in development mode. Only users allowed on that application can log in.

A Spotify rate limit waits for the `Retry-After` delay. When that header is missing, the waits are 1s, 2s, 4s, 8s, and 16s, up to 5 waits.

Tests for this module use saved API payloads, check the PKCE S256 challenge shape, and split adds into batches of 100. The manual run uses a development-mode Spotify application.

## Genre boundary

```ts
interface GenreSuggestion {
  tag: Tag;
  weight: number;
}

interface GenreSource {
  readonly id: string;
  readonly label: string;
  isConfigured(): boolean;
  getArtistTags(artistName: string): Promise<GenreSuggestion[]>;
}

interface GenreSetup {
  label: string;
  getApiKey(): string | null;
  setApiKey(value: string): void;
}
```

`Tag` is a canonical string such as `#post_punk`.

Last.fm is called in the browser with the key from Settings. `getArtistTags` uses `artist.getTopTags`, normalizes names, drops the denylist, and merges tags that share a canonical form by summing their weights. The denylist, compared after normalization, is:

- `#seen_live`
- `#favorites`
- `#favourites`
- `#favorite`
- `#favourite`
- `#awesome`
- `#all`
- `#spotify`
- `#under_2000_listeners`
- `#check_this`

A missing key, an unknown artist, a bad key, or a request failure returns no suggestions for that artist. The scan continues.

## Tag rules

### Normalization

1. Trim the text and remove one leading `#`.
2. Lowercase it.
3. Replace hyphens and whitespace with underscores.
4. Delete every remaining character that is not `a-z`, `0-9`, or `_`.
5. Collapse repeated underscores and trim underscores from both ends.
6. Reject an empty result.
7. Prefix `#`.

`post punk`, `Post-Punk`, `post_punk`, and `#post-punk` all become `#post_punk`.

### Descriptions

A hashtag in a description is `#` followed by one or more letters, digits, hyphens, or underscores. A space ends the hashtag, so a description uses `#post_punk` or `#post-punk`. Each match is normalized. Surrounding text is ignored. A playlist may contain many tags. The app never edits an existing playlist description.

### Where a track goes

The track has a set of one or more tags. For each tag, every playlist with `canAddTracks` whose parsed description contains that tag is a destination, except the selected source playlist. Destinations are unique by playlist id.

For each tag that has no destination, the plan creates a private, non-collaborative playlist:

- Name: the tag without `#`, split on `_`, each word capitalized. `#post_punk` becomes `Post Punk`. The user may edit this name on the plan before confirming.
- Description: the canonical tag alone, for example `#post_punk`.
- `isPublic: false`.

### Memory

Records are scoped by `providerId`.

```ts
interface ArtistTagRecord {
  providerId: string;
  artistId: string;
  artistName: string;
  tags: Tag[];
  updatedAt: string;
}

interface GroupTagRecord {
  providerId: string;
  artistIds: string[];
  tags: Tag[];
  updatedAt: string;
}

interface TrackTagRecord {
  providerId: string;
  trackId: string;
  tags: Tag[];
  updatedAt: string;
}
```

A group key is the track’s artist ids sorted and de-duplicated. Order on the track does not matter.

`TrackTagRecord` is used only when a music track has no artist ids.

### Resolution

For a music track with at least one artist id:

1. If a group record exists for that exact set, use its tags.
2. Otherwise, if every artist has a record and those tag sets are equal, use that set.
3. Otherwise the row needs a choice.

Suggestions for a choice are the union of saved tags on those artists and Last.fm suggestions for their names. Tags that normalize to the same value appear once. Rank by how many of the track’s artists carry the tag, then by summed Last.fm weight. Every distinct saved tag is shown. Last.fm then adds tags that are not already shown, in that rank order, up to 8. The user may select any number of them and may add their own tags. At least one valid tag is required.

When the user saves a choice:

- The group record becomes that set.
- Artists who have no record yet receive the whole set.
- Artists who already have a record keep it.

Example: a singer stored as `#post_punk` appears with a new rapper, and the user chooses `#post_punk` and `#hip_hop`. The group remembers both. The singer stays `#post_punk`. The rapper is stored as both. The next track by that same pair uses the group record and does not ask. A later solo track by the rapper uses both tags.

A music track with no artist ids uses its `TrackTagRecord` when one exists. Otherwise it asks, with manual entry only, and the answer is stored on that track id.

Episodes and local files are not resolved and are not written.

### Export

```ts
interface MemoryFile {
  version: 1;
  artistTags: ArtistTagRecord[];
  groupTags: GroupTagRecord[];
  trackTags: TrackTagRecord[];
}
```

The file contains no Client ID, tokens, or Last.fm key. Import of a version-1 file replaces the device memory after the user confirms. Any other file is rejected and memory stays as it was.

Saving a plan row writes memory immediately, including when the user later discards the plan or never confirms the library write.

## Screens and flow

One column on a phone. A wider list on desktop. Account and genre-source names come from `LibraryProvider.label` and `GenreSource.label`.

1. **Connect.** If library setup is incomplete, the screen sends the user to Settings. Otherwise the action is Connect, using the library label.
2. **Playlists.** Shows the connected account, the playlists, and the selected source. Starts a scan, opens Settings, and opens How it works.
3. **Settings.** Library setup fields, the redirect address when the library provides one, the genre-source key, export, import, and the iOS note: Share, then Add to Home Screen.
4. **How it works.** Shown the first time Playlists opens, and again from that screen.
   - Put hashtags such as `#post_punk` in a playlist description. Several hashtags are allowed. The app creates a playlist when a tag has none.
   - Choose a source playlist. The app only reads it.
   - Review the plan and pick every tag that fits when asked. The track is copied to each playlist that contains any of those tags.
   - Confirm once. This device remembers the choices. Move them to another device from Settings.
5. **Scan.** Progress for reading the source, reading writable playlists, and genre lookups. Leaving the scan writes nothing to the library.
6. **Plan.** Counts for ready, needs a choice, skipped, and playlists to create, with filters for those four. Each music row shows the track, artists, tag chips, and destination names. New playlists are marked Create. Tracks already in a destination are marked Already there and are not added again. Rows that need a choice, and ready rows, use the same multi-select and custom-tag field. Confirm stays disabled until every music track has at least one tag and the plan has at least one track to add or one playlist to create. A plan with nothing left to write says the tracks are already in place. The confirm label states how many playlists will receive tracks or be created, and that the source playlist stays as it is.
7. **Result.** Playlists created, tracks added, tracks already present, and failed rows. Retry repeats only the failed work.

The user can discard an unfinished plan. Discarding it does not roll back memory saved from row edits and does not change the library.

## Errors and recovery

- Declined login, or a returned `state` that does not match, stays on Connect. Memory is kept.
- A failed token refresh clears the session and keeps memory.
- An unreadable source stops the scan. The library is unchanged.
- A library rate limit waits up to 5 times, using the delay the provider reports. The scan or write then stops and offers Retry.
- Last.fm failure does not stop the scan.
- A dropped network stops the scan or the write that was in progress. Completed creates and adds in that write are kept and reported. The source playlist is still not written.
- Confirm reads writable playlists again and rebuilds destinations from the tags already chosen on each row. Row choices are kept. Edited names for playlists that still need to be created are kept. If the destination set or the create set differs from the plan the user was looking at, the app shows the updated plan and requires another confirmation. If they are the same, it writes.
- A failed create or add for one tag does not cancel the others. A track still goes to the destinations that succeeded.
- Retry creates the playlists that failed and adds only track ids that are still missing.
- If IndexedDB is unavailable, the app stops and explains that it cannot remember tags. It does not scan.

## Testing

Vitest. No test calls a live library or a live genre source. A fake `LibraryProvider` and a fake `GenreSource` are used.

Unit tests:

- Normalization of `post punk`, `Post-Punk`, `post_punk`, and `#post-punk` to `#post_punk`.
- Parsing several hashtags, ignoring surrounding text, and treating case and hyphens as the same tag.
- Resolution: group set wins; equal artist sets apply automatically; different sets, or any artist without a record, ask. A saved answer updates the group and artists who had no record, and leaves existing artist records unchanged. A no-artist track uses its track record.
- Planning: several tags list the track once per matching writable playlist; the source is excluded; a missing tag schedules a private playlist; tracks already present are absent from the add list; episodes and local files are skipped.
- Last.fm mapping removes the denylist, merges equal canonical tags, and ranks by artist coverage then weight. Saved tags are all shown, and at most 8 additional Last.fm tags are shown.
- Import accepts version 1 and rejects anything else without changing memory.

Flow tests:

- Scan builds a plan.
- Confirm returns to the plan without writes when the re-read changed destinations.
- Apply records a partial failure for retry and never calls `addTracks` with the source playlist id.

Manual checklist, with a real library account:

- Log in.
- Scan a small playlist.
- Confirm one created playlist and one existing tagged playlist.
- Check the source playlist is unchanged.
- Scan again and see the same artist group skip the question.
- Export and import into a second browser profile.

## Out of scope

- A backend, a sync account, or a native app-store shell.
- Removing tracks, reordering tracks, or editing a playlist the user did not just create.
- Writing hashtags into existing descriptions.
- Sharing tag memory across different library providers.
- Applying library changes without the confirmation step.
