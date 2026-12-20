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
| `src/library/types.ts` | Library types and the parent interfaces `LibraryProvider`, `PlaylistTagging`, and `LibrarySetup` |
| `src/library/spotify/` | The only library implementation, a child of those interfaces. See Spotify module. |
| `src/genres/types.ts` | `GenreSource` |
| `src/genres/musicbrainz/` | Artist search and genre weights |
| `src/tags/normalize.ts` | Canonical tags and the shared hashtag parser |
| `src/tags/resolve.ts` | Artist, group, and track memory rules |
| `src/plan/build.ts` | Destinations, creates, skips |
| `src/plan/apply.ts` | Re-read on confirm, writes, retry |
| `src/memory/` | IndexedDB, export, import |
| `src/ui/` | Screens. No imports from a library or genre implementation |

Offline use covers saved memory and the unfinished plan. The service worker caches the app shell.

On iOS, library login opens in the browser and returns to the redirect address the library shows in Settings. The session is stored so the home-screen app can continue after that.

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

interface CreatePlaylistInput {
  name: string;
  description: string;
  isPublic: boolean;
}

interface PlaylistTagging {
  readonly tagPlace: string;
  tagsOf(playlist: PlaylistSummary): string[];
  newPlaylist(input: { name: string; tags: string[] }): CreatePlaylistInput;
}

interface LibraryBrand {
  name: string;
  iconPath: string;
  urlFor(kind: "track" | "playlist", id: string): string;
}

interface LibraryProvider {
  readonly id: string;
  readonly label: string;
  readonly tagging: PlaylistTagging;
  readonly brand: LibraryBrand;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getItems(playlistId: string): Promise<LibraryItem[]>;
  createPlaylist(input: CreatePlaylistInput): Promise<PlaylistSummary>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
}

interface SetupField {
  id: string;
  label: string;
}

interface LibrarySetup {
  label: string;
  fields: SetupField[];
  details: Array<{ label: string; value: string }>;
  getValue(fieldId: string): string;
  setValue(fieldId: string, value: string): void;
  isConfigured(): boolean;
}
```

Four parent interfaces carry everything that differs between libraries:

- `LibraryProvider` signs in, reads, and writes playlists and tracks.
- `PlaylistTagging` is how a library stores tags on a playlist. `tagsOf` reads the tags of an existing playlist. `newPlaylist` turns a planned playlist, its name and tags, into what the library needs to create it. `tagPlace` is the noun the help text uses, such as "description". Planning, applying, and the screens call only these members. They never read a description or any other field to find tags.
- `LibraryBrand` is how a library asks to be credited: its name, its icon, and the address of its page for a track or a playlist.
- `LibrarySetup` lists the inputs the user must supply (`fields`) and read-only facts to show (`details`). Settings draws both without knowing what they mean.

A library is a child that implements these interfaces in its own folder. Only the composition root names a concrete library. A test fails when any other file imports one or mentions its name.

`canAddTracks` is the only write permission the rest of the app sees. Playlists with it false can still be selected as a source. Disconnect clears the library session and everything the library supplied that is saved on the device: the playlist list, the unfinished plan and last result, the saved account, and the quota note. Tag memory is the user's own record of tag choices and stays. It can be exported or replaced from Settings. Changing library setup credentials also clears the session.

`addTracks` accepts every id the plan passes. Paging, batching, and provider URIs stay inside the library implementation.

## Spotify rules the app follows

These come from the Spotify Developer Policy and Design Guidelines for Personal apps.

- Content from Spotify is credited with the Spotify icon and linked back to Spotify (see Visual design).
- Spotify data kept on the device is deleted on Disconnect.
- A quota error stops the work in progress. Opening the app makes one playlist request to see if the quota is back. When the library names a return time, the app shows it. When the browser cannot read that time, the app says to come back a day after the first refusal, and checks again on the next open. A rate limit waits and retries up to 5 times.
- Extended quota is only offered to business entities, so a Personal app cannot raise its quota. The app lowers its request volume instead.
- The app name does not contain the Spotify name, and its look uses its own violet accent, not Spotify's green.

## Spotify module

Provider behavior for Spotify lives in this module. `LibraryProvider.label` and `LibrarySetup.label` are `Spotify`. No other file imports this module except the composition root.

Its `PlaylistTagging` keeps tags in the playlist description (`tagPlace` is "description"). `tagsOf` parses the hashtags in the description. `newPlaylist` writes the description described under Where a track goes and creates the playlist private. Its `LibrarySetup` has one field, the Client ID, and one detail, the redirect address.

The module uses Authorization Code with PKCE (S256) and no client secret. Scopes are `user-read-private`, `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-private`, and `playlist-modify-public`. The Client ID is the library setup field. Tokens stay on the device, so the user stays signed in between visits. An access token lasts an hour, so the module trades the refresh token for a new one (`grant_type=refresh_token`, with the Client ID, no secret) when the access token has under a minute left, and once more when a request is answered with 401. Requests made at the same time share one refresh. Spotify's answer may carry a new refresh token, which replaces the old one, or none, in which case the old one stays. When Spotify refuses the refresh token (400 or 401), the saved tokens are deleted and the user connects again. When Spotify cannot be reached, nothing is deleted, so being offline does not sign anyone out. The redirect URI is the app origin plus `/callback`.

`canAddTracks` is true for playlists the user owns and for collaborative playlists the user can change. `addTracks` sends ids in batches of 100.

The user registers their own Spotify application and keeps it in development mode. Only users allowed on that application can log in.

A Spotify rate limit waits for the `Retry-After` delay. When that header is missing, the waits are 1s, 2s, 4s, 8s, and 16s, up to 5 waits. A `429` whose body says `QUOTA_EXCEEDED` is a development-mode quota, not a rate limit: the provider stops at once and raises a quota error. The error carries `Retry-After` when the browser can read it. `checkQuota` asks for one playlist (`/me/playlists?limit=1`), which is the quota reading playlists uses. A successful account request does not clear a playlist quota block, because those requests are counted apart.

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
```

`Tag` is a canonical string such as `#post_punk`.

MusicBrainz is called in the browser. No key is required. `getArtistTags` searches by artist name, keeps the best match when its score is at least 80, and reads that artist’s genres. Names are normalized, and genres that share a canonical form are merged by summing their counts. Requests are spaced one second apart. MusicBrainz answers a busy `503` to anonymous browser traffic, because a browser cannot set its own User-Agent. A busy answer, `429`, `502`, `504`, or a dropped connection is retried after 2, 4, and 8 seconds. If it still fails, the lookup raises `GenreLookupError`, which is different from an artist that has no genres. A weak match returns no suggestions for that artist. A lookup that fails after its retries gives no suggestions for that artist and is counted. The scan continues, and the plan says how many artists could not be looked up.

### More than one genre source

`src/genres/combine.ts` joins several `GenreSource`s into one. `combineGenreSources` asks every configured source at once and merges the answers. Each source's weights are scaled so its strongest tag is 100, then added, so a tag that several sources give ranks higher. A source that fails is skipped while another still answers. The lookup fails with `GenreLookupError` only when every configured source failed. A source that is not configured is not asked. `firstGenreAnswer` asks sources in order and keeps the first answer that has tags. Later sources are not asked. A source that returns nothing, or that fails, is skipped, and the lookup fails only when every configured source failed.

The scan asks Discogs first. Wikidata and MusicBrainz are asked together, and their answers merged, only when Discogs returns no tags or cannot be reached. When Discogs is not configured they are asked on their own.

Wikidata (`src/genres/wikidata/`) needs no key and no account. `getArtistTags` searches items by name (`wbsearchentities`, in Russian when the name has Cyrillic letters, otherwise English). A hit counts only when the text it matched is the artist's name, with one slipped letter allowed in a name of six letters or more, and its description says it is a musician or band. For the first hit that has them, it reads the "genre" statements (`wbgetclaims`, property P136) and the English names of those genres (`wbgetentities`, remembered for the session). A trailing " music" is dropped from a genre name. Each genre has weight 1, and at most 8 are kept. Calls are 1 second apart. Measured, Wikidata lets 10 to 20 calls through, then answers `429` and asks for about 41 seconds. The browser cannot read that wait, so a `429`, a server error, or a dropped connection is retried after 45, 60, and 90 seconds, and the lookup then raises `GenreLookupError`. Calls carry no custom header, so the browser sends no preflight.

Discogs (`src/genres/discogs/`) is the source asked first. It needs credentials, from one of two places. The app can carry the key and secret of its own Discogs application, set at build time as `VITE_DISCOGS_KEY` and `VITE_DISCOGS_SECRET` in a `.env.local` file that git ignores (`.env.example` shows the names). It then sends `Authorization: Discogs key=…, secret=…` and the source is on without any setup. Discogs accepts this for the database search, which only reads public data, so the OAuth flow, which is for acting as a Discogs user, is not used. Vite puts these values into the built app, so the built app must be kept to the person it belongs to. Otherwise the user can paste a free personal access token in Settings, which is sent as `Authorization: Discogs token=…` and is used instead of the built-in key. The token stays on the device. With neither, the source is off and is skipped. It searches the artist's masters (`database/search?artist=…&type=master`) and counts the styles of the results whose title starts with the artist's name. A style is kept when at least 2 masters have it or it appears on at least 15% of them. At most 10 tags are kept. When no master has a style, genres are counted instead. No master gives no tags. Refused credentials are a failed lookup and are not retried. A rate limit or server error is retried after 6, 12, and 24 seconds. Calls are 1.1 seconds apart, within Discogs's 60 a minute. Discogs asks that its data carries "Data provided by Discogs" with a link, so the plan shows that credit while a token is saved. Settings shows a section for each source that has setup fields.

Other sources were considered and not used: Chosic has no public API, and its only access is a scraper that copies the website's session. Last.fm needs a Pro subscription for a new key since 1 December 2026. Spotify no longer returns artist genres to development-mode apps. TheAudioDB, iTunes, and Deezer give one broad genre, or none for a smaller artist. ListenBrainz returns tags only for a MusicBrainz id, and its search by name needs an account token.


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

### Hashtags in text

The shared parser reads hashtags from a piece of text. A library that keeps tags in a description uses it from its `PlaylistTagging`. A hashtag is `#` followed by one or more letters, digits, hyphens, or underscores. A space ends the hashtag, so a description uses `#post_punk` or `#post-punk`. Each match is normalized. Surrounding text is ignored. A playlist may contain many tags. The app never edits an existing playlist description.

### Where a track goes

The track has a set of one or more tags. For each tag, every playlist with `canAddTracks` whose tags (`tagsOf`) contain that tag is a destination, except the selected source playlist. Destinations are unique by playlist id.

A track is already in a destination when the playlist holds its id, or holds a track with the same metadata under another id (`src/plan/presence.ts`). Two tracks have the same metadata when their title, their artists, their release (album) title, and their length in whole seconds are equal, ignoring case, accents, and punctuation, and the order of the artists. The release is part of it on purpose: the same song on a single and on an album is two different tracks, and both are added. Two copies of the same single are one track, and the second is skipped. A track whose library gives no release title has no fingerprint and is compared by id only. The same rule keeps one of two rows of the plan with equal metadata from being added twice to the same playlist, including a playlist the confirmation creates. The later row is shown as Already there and counted as already present. For each playlist the app saves the ids and the fingerprints together, with a version mark. A playlist saved without the mark, by an earlier version, is read again even when its revision is unchanged.

Tags that have no destination are handled row by row, in plan order. For one row, the tags that have no destination and are not already covered by a playlist planned for an earlier row form one new private, non-collaborative playlist. A tag already covered by a planned playlist sends the track to that planned playlist, so the new playlist covers only the remaining tags. Tags that already have a destination never create a playlist.

- The plan holds only the name and the tags of a new playlist. How they are saved is the library's `newPlaylist`. For Spotify:
- Name: each tag of the playlist without `#`, split on `_`, each word capitalized, joined by `, `. `#post_punk` becomes `Post Punk`. `#post_punk` and `#punk` become `Post Punk, Punk`. The user may edit this name on the plan before confirming. The edit is kept while the playlist covers the same set of tags.
  - Description: `Music tracks of a specific genre(-s): ` followed by the canonical tags separated by a space, for example `Music tracks of a specific genre(-s): #post_punk #punk`. The tags stay readable as hashtags, so later scans match the playlist by any of them.
  - `isPublic: false`.

A planned playlist is identified by its tags, sorted and joined by a space. Plans saved by an earlier version, where a created playlist had a single `tag`, are discarded when loaded.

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

`TrackTagRecord` holds a choice made for one track alone. It is also the only record a music track with no artist ids can have.

### Resolution

For a music track:

1. If a `TrackTagRecord` exists for it, use its tags. A choice made for one track beats what is remembered for its artists.

Then, for a track with at least one artist id:

2. If a group record exists for that exact set, use its tags.
3. Otherwise, if every artist has tags and those tag sets are equal, use that set. An artist's tags are their record, or, when they have none, the tags of the playlists that already hold them (below).
4. Otherwise the row needs a choice.

**Playlists teach the tags.** An artist who is already in a tagged playlist belongs to that playlist's tags. A playlist counts when it is writable, is not the source, and has at least one tag. The scan reads those playlists anyway, to see what is already in them, and notes which artists each holds (an `artist:` mark beside the track ids and fingerprints in what is saved for the playlist). An artist's playlist tags are the tags of all playlists that hold them, put together. So an artist in `#punk_rock` gets `#punk_rock`, and an artist in both `#punk_rock` and `#post_punk` gets both and is delivered to both. A saved record for the artist wins over their playlists, because it is the user's own choice. Playlists win over the genre sources, which only suggest. A track whose artists do not agree, such as one artist in a playlist and a guest in none, asks, with the playlist tags first among the suggestions. The tags are worked out on every scan and are not saved to memory. The row is shown ready, and the user can still change it. A track found this way needs no genre lookup. Playlists saved by an earlier version have no artists in them and are read again once.

Suggestions for a choice are the union of saved tags on those artists and MusicBrainz suggestions for their names. Tags that normalize to the same value appear once. Rank by how many of the track’s artists carry the tag, then by summed genre weight. Every distinct saved tag is shown. MusicBrainz then adds tags that are not already shown, in that rank order, up to 8. The user may select any number of them and may add their own tags. At least one valid tag is required.

The user decides how far a saved choice reaches with a switch above the list of tracks, shown while the ask and ready lists are open. It is a screen setting that starts on "All tracks by the same artists" and is not remembered. A track has the same artists as another when their artist id sets are equal, which is the group key.

When the user saves a choice with "All tracks by the same artists" (scope `artist`):

- The group record becomes that set.
- Artists who have no record yet receive the whole set.
- Artists who already have a record keep it.
- Every music track of the plan with that same set of artists gets the tags at once, whatever it showed before. A whole album takes one choice. Their button reads "Save for all N tracks". A track by other artists, such as the same artist with a guest, is a different set and is not touched.
- A `TrackTagRecord` kept for any of those tracks is deleted, because it would win over the group on the next scan and the plan would then disagree with what the next scan shows.

When the user saves a choice with "This track only" (scope `track`):

- Only a `TrackTagRecord` is written. The group and the artists are left as they were, so the artist's other tracks still ask, or still follow what is remembered for the artist.
- Only that row changes.

A track with no artist ids always behaves as "This track only".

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

The file contains no Client ID or tokens. Import of a version-1 file replaces the device memory after the user confirms. Any other file is rejected and memory stays as it was.

Saving a plan row writes memory immediately, including when the user later discards the plan or never confirms the library write.

## Screens and flow

One column on a phone. A wider list on desktop. Account and genre-source names come from `LibraryProvider.label` and `GenreSource.label`.

0. **Checking sign-in.** The first screen is a loader with the line "Checking your sign-in." It stays while the saved session is tried: the app asks the library for the account, and the library refreshes an expired token itself. If the account comes back, the app goes straight to Playlists and never shows Connect. If it does not, the app shows Connect, or Settings when library setup is incomplete. The user signs in again only when the library refuses the saved session.
1. **Connect.** If library setup is incomplete, the screen sends the user to Settings. Otherwise the action is Connect, using the library label.
2. **Playlists.** Shows the connected account, the playlists, and the selected source. Starts a scan, opens Settings, and opens How it works.
3. **Settings.** The library's setup fields and details, the genre-source key, export, import, and the iOS note: Share, then Add to Home Screen.
4. **How it works.** Shown the first time Playlists opens, and again from that screen.
   - Put hashtags such as `#post_punk` in a playlist's `tagPlace` (for Spotify, its description). Several hashtags are allowed. The app creates a playlist when a tag has none.
   - Choose a source playlist. The app only reads it.
   - Review the plan and pick every tag that fits when asked. The track is copied to each playlist that contains any of those tags.
   - Confirm once. This device remembers the choices. Move them to another device from Settings.
5. **Scan.** Progress for reading the source, reading writable playlists, and genre lookups. Leaving the scan writes nothing to the library.
6. **Plan.** Counts for ready, needs a choice, skipped, and playlists to create, with filters for those four. Each music row shows the track, artists, tag chips, and destination names. New playlists are marked Create. Tracks already in a destination are marked Already there and are not added again. Rows that need a choice, and ready rows, use the same multi-select and custom-tag field. Confirm stays disabled until every music track has at least one tag and the plan has at least one track to add or one playlist to create. A plan with nothing left to write says the tracks are already in place. The confirm label states how many playlists will receive tracks or be created, and that the source playlist stays as it is.
7. **Result.** Playlists created, tracks added, tracks already present, and failed rows. Retry repeats only the failed work.

The user can discard an unfinished plan. Discarding it does not roll back memory saved from row edits and does not change the library.

## Visual design

- Structure follows Material Design 2: top app bar, tonal card surfaces, an 8px grid, 4, 8 and 12px corner radii, filled, outlined and text buttons, filter and toggle chips, a linear progress bar for activity, and banners for messages.
- The mood is a dark music-player look: near-black surfaces, pill buttons, bold headings, and the platform sans-serif font stack.
- The theme is dark only. The accent is violet. The library's own brand colour, circle, and wave shapes are not used in the app's identity.
- Every colour, radius, and shadow is a CSS variable at the top of `src/ui/styles.css`.
- The source playlist is chosen from a searchable list. A button beside the count switches that list to a grid, and the choice is saved on the device under `genre-box.playlist-layout`. It is a display preference, so disconnect does not clear it. A playlist carries an optional `imageUrl`. The list shows it as a small picture and the grid shows it large. A playlist with no picture shows the first letter of its name. The library's playlist list already includes the picture, so showing it costs no extra request. A list saved before pictures were kept has none until the user reloads playlists. Each screen is a small component under `src/ui/components/`, and all text comes from `src/text/`.
- Layout works from a phone width up, respects safe areas for the installed app, and honours reduced motion.
- Anything shown from the library is credited to it: its icon sits in the account chip, and each track, each existing destination playlist, and the chosen source playlist links back to the library's own page. The icon is the library's, drawn unaltered in one flat colour at 24px. The link text is `Open` followed by the library name.

## Errors and recovery

- Declined login, or a returned `state` that does not match, stays on Connect. Memory is kept.
- A failed token refresh clears the session and keeps memory.
- An unreadable source stops the scan. The library is unchanged.
- A library rate limit waits up to 5 times (1, 2, 4, 8, then 16 seconds, or the reported delay when the browser can read it). The status line says the library asked us to wait. If it is still refused, the scan or write stops.
- A library quota error (a refusal marked as quota exceeded) never waits or retries. The app stops at once and says the quota is used up and can take hours to reset.
- To stay inside the quota, the scan and the confirm check read only playlists that can receive tracks: writable, not the source, and with a tag in the description. Pages of 50 playlists and 100 items are requested, and the playlist list is saved locally and reused until the user reloads it.
- A playlist carries an optional `revision`, a value that changes when its contents change (for Spotify, `snapshot_id`). A scan reuses the track ids an earlier scan read, and confirm reuses what the scan read, for every playlist whose revision is unchanged. A library that gives no revision is read every time.
- After a quota error the app remembers it on the device. Opening the app then makes no library requests: it shows the saved account and the saved playlist list, and says when the quota ran out. Pressing Load playlists, Scan, or Connect tries again, and any success clears the note.
- A genre-source failure does not stop the scan.
- A dropped network stops the scan or the write that was in progress. Completed creates and adds in that write are kept and reported. The source playlist is still not written.
- Confirm reads writable playlists again and rebuilds destinations from the tags already chosen on each row. Row choices are kept. Edited names for playlists that still need to be created are kept. If the destination set or the create set differs from the plan the user was looking at, the app shows the updated plan and requires another confirmation. If they are the same, it writes.
- A failed create or add for one tag does not cancel the others. A track still goes to the destinations that succeeded.
- Retry creates the playlists that failed and adds only track ids that are still missing.
- If IndexedDB is unavailable, the app stops and explains that it cannot remember tags. It does not scan.

## Testing

Vitest. No test calls a live library or a live genre source. A fake `LibraryProvider`, a neutral fake `PlaylistTagging`, and a fake `GenreSource` are used. Generic tests use no real library's naming.

Unit tests:

- Normalization of `post punk`, `Post-Punk`, `post_punk`, and `#post-punk` to `#post_punk`.
- Parsing several hashtags, ignoring surrounding text, and treating case and hyphens as the same tag.
- Resolution: group set wins; equal artist sets apply automatically; different sets, or any artist without a record, ask. A saved answer updates the group and artists who had no record, and leaves existing artist records unchanged. A track's own record wins over the group and the artists. Saving with the scope `artist` covers every track of the plan with the same artist set and deletes their own records. Saving with the scope `track` writes only the track's record.
- Planning: several tags list the track once per matching writable playlist; the source is excluded; a missing tag schedules a private playlist; tracks already present, by id or by equal metadata, are absent from the add list, while the same song on another release is not; episodes and local files are skipped.
- MusicBrainz mapping merges equal canonical tags and ranks by artist coverage then weight. Saved tags are all shown, and at most 8 additional MusicBrainz tags are shown. A match below score 80 is ignored.
- Spotify tagging: the description it writes reads back as the same tags, and hand-written hashtags are read.
- Spotify setup: one Client ID field, the redirect detail, and unknown fields are ignored.
- Boundary: no file outside `src/library/spotify/` and the composition root names or imports Spotify.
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
