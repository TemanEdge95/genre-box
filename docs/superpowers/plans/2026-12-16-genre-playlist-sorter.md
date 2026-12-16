# Genre Playlist Sorter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static PWA that copies tracks from a selected library playlist into every writable playlist whose description contains one of the track’s genre tags, after one confirmation, and remembers those choices on the device.

**Architecture:** Screens talk to an app controller. The controller uses `LibraryProvider` and `GenreSource`. Only `src/main.tsx` constructs the Spotify and Last.fm implementations. Tag rules, planning, and memory are pure or storage-backed modules tested without network.

**Tech Stack:** React 19.3.1, TypeScript 7.0.2, Vite 8.4.4, Vitest 5.1.2, vite-plugin-pwa 2.0.0, idb 8.0.4, fake-indexeddb 6.2.9.

## Global Constraints

- Static PWA: React, TypeScript, Vite, a web manifest, and a service worker. It installs on desktop, Android, and iOS.
- Screens talk to app services. They do not import the library implementation or the genre-source implementation.
- A track may have several tags. It is copied to every writable playlist that contains any of those tags. A playlist that matches more than one tag receives the track once.
- A tag with no matching playlist produces one new private playlist.
- The user reviews the whole plan and confirms once. The library is unchanged before that confirmation.
- Tag memory stays on the device. Export and import move it. There is no sync account.
- An unfinished plan is stored on the device and can be resumed. Scanning and writing need a network connection.
- Provider behavior for Spotify lives in `src/library/spotify/`. `LibraryProvider.label` and `LibrarySetup.label` are `Spotify`. No other file imports that module except `src/main.tsx`.
- The selected playlist is never modified.
- Normalization: trim, remove one leading `#`, lowercase, replace hyphens and whitespace with underscores, delete every other character that is not `a-z`, `0-9`, or `_`, collapse and trim underscores, reject empty, prefix `#`.
- A description hashtag is `#` followed by letters, digits, hyphens, or underscores. A space ends it.
- Existing playlist descriptions are never edited.
- Resolve a music track with artists by group record, then by equal artist sets, otherwise ask.
- Saving a choice overwrites the group set, fills artists who have no record with the whole set, and leaves existing artist records unchanged.
- A music track with no artist ids uses a track record.
- Episodes and local files are skipped and never written.
- Saved tags are all shown. Last.fm adds at most 8 more, after the non-genre denylist.
- Import accepts only version 1 and replaces memory after confirmation.
- Confirm re-reads writable playlists. A changed destination or create set returns the user to the plan. Row choices and edited create names are kept.
- Adds skip tracks already present. Creates and adds for one tag do not cancel the others.
- A library rate limit waits up to 5 times. IndexedDB failure blocks the app and does not scan.
- The export file contains no Client ID, tokens, or Last.fm key.
- Disconnect, or changing library credentials, clears the session and keeps tag memory.

---

## File structure

| File | Responsibility |
| --- | --- |
| `src/library/types.ts` | Library interfaces |
| `src/genres/types.ts` | Genre interfaces |
| `src/tags/normalize.ts` | Canonical tags, description parsing, playlist titles |
| `src/tags/resolve.ts` | Memory rules and suggestion ranking |
| `src/plan/build.ts` | Destinations, creates, confirm eligibility |
| `src/plan/apply.ts` | Re-read, write, retry |
| `src/memory/types.ts` | Memory records and `TagMemory` |
| `src/memory/transfer.ts` | Version-1 parse |
| `src/memory/db.ts` | IndexedDB |
| `src/genres/lastfm/map.ts` | Top-tag payload to suggestions |
| `src/genres/lastfm/source.ts` | Last.fm `GenreSource` |
| `src/app/scan.ts` | Read library, resolve, build plan |
| `src/app/controller.ts` | The surface screens call |
| `src/library/spotify/pkce.ts` | PKCE verifier and S256 challenge |
| `src/library/spotify/map.ts` | API payloads to library types, batches of 100 |
| `src/library/spotify/library.ts` | Spotify `LibraryProvider` |
| `src/ui/` | Screens |
| `src/main.tsx` | Composition root |

---

### Task 1: Project scaffold and tag text

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.tsx`, `src/library/types.ts`, `src/genres/types.ts`, `src/tags/normalize.ts`
- Test: `tests/tags/normalize.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `Tag`, `normalizeTag(input: string): Tag | null`, `parseDescriptionTags(description: string): Tag[]`, `playlistNameFromTag(tag: Tag): string`, plus `LibraryProvider`, `LibrarySetup`, `GenreSource`, and `GenreSetup` as specified below

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { normalizeTag, parseDescriptionTags, playlistNameFromTag } from "../../src/tags/normalize";

describe("normalizeTag", () => {
  it("canonicalizes equivalent genre text", () => {
    expect(normalizeTag("post punk")).toBe("#post_punk");
    expect(normalizeTag("Post-Punk")).toBe("#post_punk");
    expect(normalizeTag("post_punk")).toBe("#post_punk");
    expect(normalizeTag("#post-punk")).toBe("#post_punk");
  });

  it("rejects empty tags", () => {
    expect(normalizeTag("   ")).toBeNull();
    expect(normalizeTag("---")).toBeNull();
  });
});

describe("parseDescriptionTags", () => {
  it("reads several hashtags and ignores surrounding text", () => {
    expect(parseDescriptionTags("Listen to #Post-Punk and #gothic_rock today")).toEqual([
      "#post_punk",
      "#gothic_rock",
    ]);
  });

  it("ends a hashtag at a space", () => {
    expect(parseDescriptionTags("#post punk")).toEqual(["#post"]);
  });
});

describe("playlistNameFromTag", () => {
  it("titles the tag", () => {
    expect(playlistNameFromTag("#post_punk")).toBe("Post Punk");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/tags/normalize.test.ts`

Expected: FAIL because `src/tags/normalize.ts` does not exist. If npm itself is missing, create the scaffold in Step 3 first, then re-run this test and confirm it fails on the missing module before implementing it.

- [ ] **Step 3: Write the scaffold and implementation**

`package.json`

```json
{
  "name": "genre-box",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "preview": "vite preview"
  },
  "dependencies": {
    "idb": "8.0.4",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/react": "16.3.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "fake-indexeddb": "6.2.9",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vite": "8.4.4",
    "vite-plugin-pwa": "2.0.0",
    "vitest": "5.1.2"
  }
}
```

`tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

`vite.config.ts`

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
  },
});
```

`index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Genre Box</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`.gitignore`

```
node_modules
dist
```

`src/library/types.ts`

```ts
export interface LibraryAccount {
  providerId: string;
  providerLabel: string;
  userLabel: string;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  description: string;
  trackCount: number | null;
  canAddTracks: boolean;
}

export interface ArtistRef {
  id: string;
  name: string;
}

export type LibraryItemKind = "track" | "episode" | "local";

export interface LibraryItem {
  id: string;
  name: string;
  artists: ArtistRef[];
  kind: LibraryItemKind;
}

export interface CreatePlaylistInput {
  name: string;
  description: string;
  isPublic: boolean;
}

export interface LibraryProvider {
  readonly id: string;
  readonly label: string;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getItems(playlistId: string): Promise<LibraryItem[]>;
  createPlaylist(input: CreatePlaylistInput): Promise<PlaylistSummary>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
}

export interface LibrarySetup {
  label: string;
  redirectUri: string;
  getClientId(): string | null;
  setClientId(value: string): void;
}
```

`src/genres/types.ts`

```ts
import type { Tag } from "../tags/normalize";

export interface GenreSuggestion {
  tag: Tag;
  weight: number;
}

export interface GenreSource {
  readonly id: string;
  readonly label: string;
  isConfigured(): boolean;
  getArtistTags(artistName: string): Promise<GenreSuggestion[]>;
}

export interface GenreSetup {
  label: string;
  getApiKey(): string | null;
  setApiKey(value: string): void;
}
```

`src/tags/normalize.ts`

```ts
export type Tag = string;

export function normalizeTag(input: string): Tag | null {
  let text = input.trim();
  if (text.startsWith("#")) text = text.slice(1);
  text = text.toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  text = text.replace(/_+/g, "_").replace(/^_|_$/g, "");
  if (!text) return null;
  return `#${text}`;
}

export function parseDescriptionTags(description: string): Tag[] {
  const tags: Tag[] = [];
  const seen = new Set<string>();
  for (const match of description.matchAll(/#([A-Za-z0-9_-]+)/g)) {
    const tag = normalizeTag(match[1] ?? "");
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      tags.push(tag);
    }
  }
  return tags;
}

export function playlistNameFromTag(tag: Tag): string {
  return tag
    .slice(1)
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function uniqueTags(tags: readonly Tag[]): Tag[] {
  return [...new Set(tags)].sort();
}

export function sameTags(left: readonly Tag[], right: readonly Tag[]): boolean {
  const a = uniqueTags(left);
  const b = uniqueTags(right);
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}
```

`src/main.tsx`

```tsx
import { createRoot } from "react-dom/client";

createRoot(document.getElementById("root")!).render(<p>Genre Box</p>);
```

Run `npm install` from the project root.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/tags/normalize.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html .gitignore src tests
git commit -m "$(cat <<'EOF'
feat: canonicalize genre tags and playlist hashtags

EOF
)"
```

---

### Task 2: Resolution and suggestion ranking

**Files:**
- Create: `src/tags/resolve.ts`
- Test: `tests/tags/resolve.test.ts`

**Interfaces:**
- Consumes: `Tag`, `sameTags`, `uniqueTags`, `ArtistRef`, `LibraryItem`, `GenreSuggestion`
- Produces:

```ts
export interface ArtistTagRecord {
  providerId: string;
  artistId: string;
  artistName: string;
  tags: Tag[];
  updatedAt: string;
}

export interface GroupTagRecord {
  providerId: string;
  artistIds: string[];
  tags: Tag[];
  updatedAt: string;
}

export interface TrackTagRecord {
  providerId: string;
  trackId: string;
  tags: Tag[];
  updatedAt: string;
}

export type Resolution =
  | { status: "ready"; tags: Tag[]; reason: "group" | "artists" | "track" }
  | { status: "ask"; suggestions: Tag[] };

export function resolveItem(input: {
  item: LibraryItem;
  group: GroupTagRecord | null;
  savedArtists: ArtistTagRecord[];
  track: TrackTagRecord | null;
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
}): Resolution;

export function recordsForChoice(input: {
  providerId: string;
  trackId: string;
  artists: ArtistRef[];
  existingArtistIds: ReadonlySet<string>;
  tags: Tag[];
  now: string;
}): {
  group: GroupTagRecord | null;
  artists: ArtistTagRecord[];
  track: TrackTagRecord | null;
};
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import type { LibraryItem } from "../../src/library/types";
import { recordsForChoice, resolveItem } from "../../src/tags/resolve";

const track = (artists: { id: string; name: string }[]): LibraryItem => ({
  id: "t1",
  name: "Song",
  artists,
  kind: "track",
});

describe("resolveItem", () => {
  it("uses the saved group set", () => {
    const result = resolveItem({
      item: track([
        { id: "b", name: "B" },
        { id: "a", name: "A" },
      ]),
      group: {
        providerId: "library",
        artistIds: ["a", "b"],
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
      savedArtists: [],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({
      status: "ready",
      tags: ["#hip_hop", "#post_punk"],
      reason: "group",
    });
  });

  it("uses equal artist sets", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ready", tags: ["#post_punk"], reason: "artists" });
  });

  it("asks when artist sets differ and lists every saved tag plus at most 8 genre tags", () => {
    const genre = Array.from({ length: 9 }, (_, index) => ({
      tag: `#genre_${index}`,
      weight: index,
    }));
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#hip_hop"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map([["a", genre]]),
    });
    expect(result.status).toBe("ask");
    if (result.status !== "ask") return;
    expect(result.suggestions.slice(0, 2)).toEqual(["#hip_hop", "#post_punk"]);
    expect(result.suggestions).toHaveLength(10);
    expect(result.suggestions).not.toContain("#genre_0");
  });

  it("asks when any artist has no record", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: ["#post_punk"] });
  });

  it("uses a track record when the track has no artists", () => {
    const result = resolveItem({
      item: track([]),
      group: null,
      savedArtists: [],
      track: { providerId: "library", trackId: "t1", tags: ["#ambient"], updatedAt: "t" },
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ready", tags: ["#ambient"], reason: "track" });
  });
});

describe("recordsForChoice", () => {
  it("saves the group and only artists who had no record", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [
        { id: "singer", name: "Singer" },
        { id: "rapper", name: "Rapper" },
      ],
      existingArtistIds: new Set(["singer"]),
      tags: ["#hip_hop", "#post_punk"],
      now: "2026-12-16T00:00:00.000Z",
    });
    expect(saved.group).toMatchObject({
      artistIds: ["rapper", "singer"],
      tags: ["#hip_hop", "#post_punk"],
    });
    expect(saved.artists).toEqual([
      {
        providerId: "library",
        artistId: "rapper",
        artistName: "Rapper",
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
    ]);
    expect(saved.track).toBeNull();
  });

  it("saves a track record when there are no artists", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [],
      existingArtistIds: new Set(),
      tags: ["#ambient"],
      now: "2026-12-16T00:00:00.000Z",
    });
    expect(saved.group).toBeNull();
    expect(saved.artists).toEqual([]);
    expect(saved.track).toMatchObject({ trackId: "t1", tags: ["#ambient"] });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/tags/resolve.test.ts`

Expected: FAIL with `resolveItem` not defined

- [ ] **Step 3: Write minimal implementation**

`src/tags/resolve.ts`

```ts
import type { GenreSuggestion } from "../genres/types";
import type { ArtistRef, LibraryItem } from "../library/types";
import { sameTags, uniqueTags, type Tag } from "./normalize";

export interface ArtistTagRecord {
  providerId: string;
  artistId: string;
  artistName: string;
  tags: Tag[];
  updatedAt: string;
}

export interface GroupTagRecord {
  providerId: string;
  artistIds: string[];
  tags: Tag[];
  updatedAt: string;
}

export interface TrackTagRecord {
  providerId: string;
  trackId: string;
  tags: Tag[];
  updatedAt: string;
}

export type Resolution =
  | { status: "ready"; tags: Tag[]; reason: "group" | "artists" | "track" }
  | { status: "ask"; suggestions: Tag[] };

function artistIdsOf(artists: readonly ArtistRef[]): string[] {
  return [...new Set(artists.map((artist) => artist.id).filter(Boolean))].sort();
}

export function rankSuggestions(input: {
  artists: readonly ArtistRef[];
  saved: readonly ArtistTagRecord[];
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
}): Tag[] {
  const scores = new Map<string, { artists: Set<string>; weight: number; saved: boolean }>();
  const add = (tag: Tag, artistId: string, weight: number, saved: boolean) => {
    const score = scores.get(tag) ?? { artists: new Set<string>(), weight: 0, saved: false };
    score.artists.add(artistId);
    score.weight += weight;
    score.saved = score.saved || saved;
    scores.set(tag, score);
  };
  for (const record of input.saved) {
    for (const tag of uniqueTags(record.tags)) add(tag, record.artistId, 0, true);
  }
  for (const artistId of artistIdsOf(input.artists)) {
    for (const suggestion of input.genreByArtistId.get(artistId) ?? []) {
      add(suggestion.tag, artistId, suggestion.weight, false);
    }
  }
  const ranked = [...scores.entries()].sort((left, right) => {
    const byArtists = right[1].artists.size - left[1].artists.size;
    if (byArtists !== 0) return byArtists;
    const byWeight = right[1].weight - left[1].weight;
    if (byWeight !== 0) return byWeight;
    return left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0;
  });
  const saved = ranked.filter((entry) => entry[1].saved).map(([tag]) => tag);
  const extra = ranked.filter((entry) => !entry[1].saved).slice(0, 8).map(([tag]) => tag);
  return [...saved, ...extra];
}

export function resolveItem(input: {
  item: LibraryItem;
  group: GroupTagRecord | null;
  savedArtists: ArtistTagRecord[];
  track: TrackTagRecord | null;
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
}): Resolution {
  const artistIds = artistIdsOf(input.item.artists);
  if (artistIds.length === 0) {
    if (input.track && input.track.tags.length > 0) {
      return { status: "ready", tags: uniqueTags(input.track.tags), reason: "track" };
    }
    return { status: "ask", suggestions: [] };
  }
  if (input.group && input.group.tags.length > 0 && sameTags(input.group.artistIds, artistIds)) {
    return { status: "ready", tags: uniqueTags(input.group.tags), reason: "group" };
  }
  const savedById = new Map(
    input.savedArtists.filter((record) => record.tags.length > 0).map((record) => [record.artistId, record]),
  );
  if (artistIds.every((id) => savedById.has(id))) {
    const sets = artistIds.map((id) => uniqueTags(savedById.get(id)!.tags));
    if (sets.every((set) => sameTags(set, sets[0] ?? []))) {
      return { status: "ready", tags: sets[0] ?? [], reason: "artists" };
    }
  }
  return {
    status: "ask",
    suggestions: rankSuggestions({
      artists: input.item.artists,
      saved: [...savedById.values()],
      genreByArtistId: input.genreByArtistId,
    }),
  };
}

export function recordsForChoice(input: {
  providerId: string;
  trackId: string;
  artists: ArtistRef[];
  existingArtistIds: ReadonlySet<string>;
  tags: Tag[];
  now: string;
}): {
  group: GroupTagRecord | null;
  artists: ArtistTagRecord[];
  track: TrackTagRecord | null;
} {
  const tags = uniqueTags(input.tags);
  const ids = artistIdsOf(input.artists);
  if (ids.length === 0) {
    return {
      group: null,
      artists: [],
      track: { providerId: input.providerId, trackId: input.trackId, tags, updatedAt: input.now },
    };
  }
  const names = new Map(input.artists.map((artist) => [artist.id, artist.name]));
  return {
    group: { providerId: input.providerId, artistIds: ids, tags, updatedAt: input.now },
    artists: ids
      .filter((id) => !input.existingArtistIds.has(id))
      .map((id) => ({
        providerId: input.providerId,
        artistId: id,
        artistName: names.get(id) ?? id,
        tags,
        updatedAt: input.now,
      })),
    track: null,
  };
}
```

`sameTags` compares tag arrays, and group artist ids are already sorted unique strings. `sameTags` sorts and dedupes, so it also compares id lists. Use it for both.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/tags/resolve.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/tags/resolve.ts tests/tags/resolve.test.ts
git commit -m "$(cat <<'EOF'
feat: resolve track tags from artist and group memory

EOF
)"
```

---

### Task 3: Plan builder

**Files:**
- Create: `src/plan/build.ts`
- Test: `tests/plan/build.test.ts`

**Interfaces:**
- Consumes: `LibraryItem`, `PlaylistSummary`, `Tag`, `parseDescriptionTags`, `playlistNameFromTag`
- Produces:

```ts
export type ItemDecision =
  | { status: "skipped"; reason: "episode" | "local" }
  | { status: "ask"; suggestions: Tag[] }
  | { status: "ready"; tags: Tag[] };

export interface PlanRow {
  key: string;
  item: LibraryItem;
  state: "ready" | "ask" | "skipped";
  skipReason?: "episode" | "local";
  tags: Tag[];
  suggestions: Tag[];
  destinations: Array<
    | { kind: "existing"; playlistId: string; name: string; alreadyPresent: boolean }
    | { kind: "create"; tag: Tag; name: string }
  >;
}

export interface PlannedCreate {
  tag: Tag;
  name: string;
  description: Tag;
  isPublic: false;
}

export interface Plan {
  sourcePlaylistId: string;
  rows: PlanRow[];
  creates: PlannedCreate[];
}

export function buildPlan(input: {
  sourcePlaylistId: string;
  entries: Array<{ item: LibraryItem; decision: ItemDecision }>;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: ReadonlyMap<string, ReadonlySet<string>>;
  createNames?: ReadonlyMap<string, string>;
}): Plan;

export function destinationSignature(plan: Plan): string;
export function nothingToWrite(plan: Plan): boolean;
export function confirmCount(plan: Plan): number;
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import type { LibraryItem, PlaylistSummary } from "../../src/library/types";
import { buildPlan, confirmCount, destinationSignature, nothingToWrite } from "../../src/plan/build";

const song = (id: string, name = "Song"): LibraryItem => ({
  id,
  name,
  artists: [{ id: "a", name: "A" }],
  kind: "track",
});

const playlist = (id: string, description: string, canAddTracks = true): PlaylistSummary => ({
  id,
  name: id,
  description,
  trackCount: null,
  canAddTracks,
});

describe("buildPlan", () => {
  it("lists a track once for every matching writable playlist and excludes the source", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk", "#gothic_rock"] } }],
      playlists: [
        playlist("source", "#post_punk"),
        playlist("dark", "#post_punk #gothic_rock"),
        playlist("other", "#post_punk"),
        playlist("followed", "#post_punk", false),
      ],
      trackIdsByPlaylist: new Map([["dark", new Set(["t1"])]]),
    });
    expect(plan.creates).toEqual([]);
    expect(plan.rows[0]?.destinations).toEqual([
      { kind: "existing", playlistId: "dark", name: "dark", alreadyPresent: true },
      { kind: "existing", playlistId: "other", name: "other", alreadyPresent: false },
    ]);
  });

  it("schedules one private playlist when a tag has no destination", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } },
        { item: song("t2"), decision: { status: "ready", tags: ["#post_punk"] } },
      ],
      playlists: [],
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.creates).toEqual([
      { tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false },
    ]);
    expect(plan.rows.every((row) => row.destinations.length === 1)).toBe(true);
  });

  it("keeps an edited create name", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      trackIdsByPlaylist: new Map(),
      createNames: new Map([["#post_punk", "Dark 80s"]]),
    });
    expect(plan.creates[0]?.name).toBe("Dark 80s");
  });

  it("skips episodes and local files", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: { ...song(""), kind: "episode", name: "Ep" }, decision: { status: "skipped", reason: "episode" } },
        { item: { ...song("local"), kind: "local" }, decision: { status: "skipped", reason: "local" } },
      ],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.rows.map((row) => row.state)).toEqual(["skipped", "skipped"]);
    expect(plan.creates).toEqual([]);
  });

  it("disables confirm when every match is already present", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map([["dest", new Set(["t1"])]]),
    });
    expect(nothingToWrite(plan)).toBe(true);
    expect(confirmCount(plan)).toBe(0);
  });

  it("changes signature when the destination set changes", () => {
    const first = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      trackIdsByPlaylist: new Map(),
    });
    const second = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map(),
    });
    expect(destinationSignature(first)).not.toBe(destinationSignature(second));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/plan/build.test.ts`

Expected: FAIL with `buildPlan` not defined

- [ ] **Step 3: Write minimal implementation**

`src/plan/build.ts`

```ts
import type { LibraryItem, PlaylistSummary } from "../library/types";
import { parseDescriptionTags, playlistNameFromTag, type Tag } from "../tags/normalize";

export type ItemDecision =
  | { status: "skipped"; reason: "episode" | "local" }
  | { status: "ask"; suggestions: Tag[] }
  | { status: "ready"; tags: Tag[] };

export interface ExistingDestination {
  kind: "existing";
  playlistId: string;
  name: string;
  alreadyPresent: boolean;
}

export interface CreateDestination {
  kind: "create";
  tag: Tag;
  name: string;
}

export type RowDestination = ExistingDestination | CreateDestination;

export interface PlanRow {
  key: string;
  item: LibraryItem;
  state: "ready" | "ask" | "skipped";
  skipReason?: "episode" | "local";
  tags: Tag[];
  suggestions: Tag[];
  destinations: RowDestination[];
}

export interface PlannedCreate {
  tag: Tag;
  name: string;
  description: Tag;
  isPublic: false;
}

export interface Plan {
  sourcePlaylistId: string;
  rows: PlanRow[];
  creates: PlannedCreate[];
}

export function buildPlan(input: {
  sourcePlaylistId: string;
  entries: Array<{ item: LibraryItem; decision: ItemDecision }>;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: ReadonlyMap<string, ReadonlySet<string>>;
  createNames?: ReadonlyMap<string, string>;
}): Plan {
  const byTag = new Map<string, PlaylistSummary[]>();
  for (const playlist of input.playlists) {
    if (!playlist.canAddTracks || playlist.id === input.sourcePlaylistId) continue;
    for (const tag of parseDescriptionTags(playlist.description)) {
      const list = byTag.get(tag) ?? [];
      list.push(playlist);
      byTag.set(tag, list);
    }
  }
  const creates: PlannedCreate[] = [];
  const seenCreates = new Set<string>();
  const rows = input.entries.map((entry, index) => {
    const key = entry.item.id || `${entry.item.kind}:${index}`;
    if (entry.decision.status === "skipped") {
      return {
        key,
        item: entry.item,
        state: "skipped" as const,
        skipReason: entry.decision.reason,
        tags: [],
        suggestions: [],
        destinations: [],
      };
    }
    const tags = entry.decision.status === "ready" ? entry.decision.tags : [];
    const suggestions = entry.decision.status === "ask" ? entry.decision.suggestions : [];
    const destinations: RowDestination[] = [];
    for (const tag of tags) {
      const matches = byTag.get(tag) ?? [];
      if (matches.length === 0) {
        const name = input.createNames?.get(tag) || playlistNameFromTag(tag);
        if (!seenCreates.has(tag)) {
          seenCreates.add(tag);
          creates.push({ tag, name, description: tag, isPublic: false });
        }
        destinations.push({ kind: "create", tag, name });
      } else {
        for (const playlist of matches) {
          destinations.push({
            kind: "existing",
            playlistId: playlist.id,
            name: playlist.name,
            alreadyPresent: input.trackIdsByPlaylist.get(playlist.id)?.has(entry.item.id) ?? false,
          });
        }
      }
    }
    return {
      key,
      item: entry.item,
      state: entry.decision.status === "ask" && tags.length === 0 ? ("ask" as const) : ("ready" as const),
      tags,
      suggestions,
      destinations,
    };
  });
  return { sourcePlaylistId: input.sourcePlaylistId, rows, creates };
}

export function destinationSignature(plan: Plan): string {
  const playlists = new Set<string>();
  for (const row of plan.rows) {
    for (const destination of row.destinations) {
      if (destination.kind === "existing") playlists.add(destination.playlistId);
    }
  }
  return JSON.stringify({
    creates: plan.creates.map((create) => create.tag).sort(),
    playlists: [...playlists].sort(),
  });
}

export function nothingToWrite(plan: Plan): boolean {
  const music = plan.rows.filter((row) => row.state !== "skipped");
  const hasAdd = music.some((row) =>
    row.destinations.some((destination) => destination.kind === "existing" && !destination.alreadyPresent),
  );
  return music.length > 0 && music.every((row) => row.tags.length > 0) && plan.creates.length === 0 && !hasAdd;
}

export function confirmCount(plan: Plan): number {
  const ids = new Set<string>();
  for (const row of plan.rows) {
    for (const destination of row.destinations) {
      if (destination.kind === "existing" && !destination.alreadyPresent) ids.add(destination.playlistId);
    }
  }
  return ids.size + plan.creates.length;
}

export function decisionsFromPlan(plan: Plan): Array<{ item: LibraryItem; decision: ItemDecision }> {
  return plan.rows.map((row) => {
    if (row.state === "skipped") {
      return { item: row.item, decision: { status: "skipped", reason: row.skipReason ?? "local" } };
    }
    if (row.tags.length === 0) return { item: row.item, decision: { status: "ask", suggestions: row.suggestions } };
    return { item: row.item, decision: { status: "ready", tags: row.tags } };
  });
}
```

A row with tags is `ready` even if it started as a question. A question with no tags stays `ask`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/plan/build.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/plan/build.ts tests/plan/build.test.ts
git commit -m "$(cat <<'EOF'
feat: plan genre destinations without changing the source playlist

EOF
)"
```

---

### Task 4: Memory file and IndexedDB

**Files:**
- Create: `src/memory/types.ts`, `src/memory/transfer.ts`, `src/memory/db.ts`
- Test: `tests/memory/transfer.test.ts`, `tests/memory/db.test.ts`

**Interfaces:**
- Consumes: `ArtistTagRecord`, `GroupTagRecord`, `TrackTagRecord` from `src/tags/resolve.ts`. Move those three interfaces into `src/memory/types.ts` and re-export them from `src/tags/resolve.ts` so Task 2 imports keep working.
- Produces:

```ts
export interface MemoryFile {
  version: 1;
  artistTags: ArtistTagRecord[];
  groupTags: GroupTagRecord[];
  trackTags: TrackTagRecord[];
}

export function parseMemoryFile(value: unknown): MemoryFile;

export interface TagMemory {
  getArtist(providerId: string, artistId: string): Promise<ArtistTagRecord | null>;
  getGroup(providerId: string, artistIds: readonly string[]): Promise<GroupTagRecord | null>;
  getTrack(providerId: string, trackId: string): Promise<TrackTagRecord | null>;
  saveArtist(record: ArtistTagRecord): Promise<void>;
  saveGroup(record: GroupTagRecord): Promise<void>;
  saveTrack(record: TrackTagRecord): Promise<void>;
  replaceAll(file: MemoryFile): Promise<void>;
  exportAll(): Promise<MemoryFile>;
}

export function openMemory(): Promise<TagMemory>;
```

- [ ] **Step 1: Write the failing tests**

`tests/memory/transfer.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { parseMemoryFile } from "../../src/memory/transfer";

describe("parseMemoryFile", () => {
  it("accepts version 1", () => {
    expect(parseMemoryFile({ version: 1, artistTags: [], groupTags: [], trackTags: [] })).toEqual({
      version: 1,
      artistTags: [],
      groupTags: [],
      trackTags: [],
    });
  });

  it("rejects anything else", () => {
    expect(() => parseMemoryFile({ version: 2, artistTags: [], groupTags: [], trackTags: [] })).toThrow(
      /version 1/,
    );
    expect(() => parseMemoryFile(null)).toThrow(/version 1/);
  });
});
```

`tests/memory/db.test.ts`

```ts
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openMemory } from "../../src/memory/db";

describe("openMemory", () => {
  it("replaces memory on import and exports only tag records", async () => {
    const memory = await openMemory();
    await memory.saveArtist({
      providerId: "library",
      artistId: "a",
      artistName: "A",
      tags: ["#old"],
      updatedAt: "t",
    });
    await memory.replaceAll({
      version: 1,
      artistTags: [
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t2" },
      ],
      groupTags: [],
      trackTags: [],
    });
    expect(await memory.getArtist("library", "a")).toBeNull();
    expect(await memory.exportAll()).toEqual({
      version: 1,
      artistTags: [
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t2" },
      ],
      groupTags: [],
      trackTags: [],
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/memory/transfer.test.ts tests/memory/db.test.ts`

Expected: FAIL with missing modules

- [ ] **Step 3: Write minimal implementation**

Move the three record interfaces from `src/tags/resolve.ts` into `src/memory/types.ts` and add `TagMemory` and `MemoryFile` there. In `src/tags/resolve.ts`, import the records from `../memory/types` and re-export them.

`src/memory/transfer.ts`

```ts
import type { MemoryFile } from "./types";

export function parseMemoryFile(value: unknown): MemoryFile {
  if (!value || typeof value !== "object") throw new Error("This file is not version 1 tag memory.");
  const file = value as Partial<MemoryFile>;
  if (file.version !== 1 || !Array.isArray(file.artistTags) || !Array.isArray(file.groupTags) || !Array.isArray(file.trackTags)) {
    throw new Error("This file is not version 1 tag memory.");
  }
  return { version: 1, artistTags: file.artistTags, groupTags: file.groupTags, trackTags: file.trackTags };
}
```

`src/memory/db.ts` uses `openDB` from `idb` with database `genre-box`, version 1, and stores `artistTags`, `groupTags`, and `trackTags`. Keys are `` `${providerId}\0${artistId}` ``, `` `${providerId}\0${[...artistIds].sort().join("\0")}` ``, and `` `${providerId}\0${trackId}` ``. `replaceAll` clears the three stores, then writes the file. `exportAll` returns `{ version: 1, artistTags, groupTags, trackTags }` and nothing else. `getGroup` sorts ids before building the key.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/memory/transfer.test.ts tests/memory/db.test.ts tests/tags/resolve.test.ts`

Expected: PASS, including the existing resolve tests after the interface move

- [ ] **Step 5: Commit**

```bash
git add src/memory src/tags/resolve.ts tests/memory
git commit -m "$(cat <<'EOF'
feat: store tag memory on the device and import version 1 files

EOF
)"
```

The `db.ts` body must be written out in full during implementation, not left as a description. The complete module is:

```ts
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { ArtistTagRecord, GroupTagRecord, MemoryFile, TagMemory, TrackTagRecord } from "./types";

interface Schema extends DBSchema {
  artistTags: { key: string; value: ArtistTagRecord };
  groupTags: { key: string; value: GroupTagRecord };
  trackTags: { key: string; value: TrackTagRecord };
}

const artistKey = (providerId: string, artistId: string) => `${providerId}\0${artistId}`;
const groupKey = (providerId: string, artistIds: readonly string[]) =>
  `${providerId}\0${[...new Set(artistIds)].sort().join("\0")}`;
const trackKey = (providerId: string, trackId: string) => `${providerId}\0${trackId}`;

function memoryFrom(db: IDBPDatabase<Schema>): TagMemory {
  return {
    async getArtist(providerId, artistId) {
      return (await db.get("artistTags", artistKey(providerId, artistId))) ?? null;
    },
    async getGroup(providerId, artistIds) {
      return (await db.get("groupTags", groupKey(providerId, artistIds))) ?? null;
    },
    async getTrack(providerId, trackId) {
      return (await db.get("trackTags", trackKey(providerId, trackId))) ?? null;
    },
    async saveArtist(record) {
      await db.put("artistTags", record, artistKey(record.providerId, record.artistId));
    },
    async saveGroup(record) {
      await db.put("groupTags", { ...record, artistIds: [...record.artistIds].sort() }, groupKey(record.providerId, record.artistIds));
    },
    async saveTrack(record) {
      await db.put("trackTags", record, trackKey(record.providerId, record.trackId));
    },
    async replaceAll(file) {
      const tx = db.transaction(["artistTags", "groupTags", "trackTags"], "readwrite");
      await Promise.all([tx.objectStore("artistTags").clear(), tx.objectStore("groupTags").clear(), tx.objectStore("trackTags").clear()]);
      for (const record of file.artistTags) await tx.objectStore("artistTags").put(record, artistKey(record.providerId, record.artistId));
      for (const record of file.groupTags) {
        await tx.objectStore("groupTags").put({ ...record, artistIds: [...record.artistIds].sort() }, groupKey(record.providerId, record.artistIds));
      }
      for (const record of file.trackTags) await tx.objectStore("trackTags").put(record, trackKey(record.providerId, record.trackId));
      await tx.done;
    },
    async exportAll() {
      const [artistTags, groupTags, trackTags] = await Promise.all([
        db.getAll("artistTags"),
        db.getAll("groupTags"),
        db.getAll("trackTags"),
      ]);
      return { version: 1, artistTags, groupTags, trackTags };
    },
  };
}

export async function openMemory(): Promise<TagMemory> {
  const db = await openDB<Schema>("genre-box", 1, {
    upgrade(database) {
      database.createObjectStore("artistTags");
      database.createObjectStore("groupTags");
      database.createObjectStore("trackTags");
    },
  });
  return memoryFrom(db);
}
```

---

### Task 5: Last.fm tag mapping

**Files:**
- Create: `src/genres/lastfm/map.ts`
- Test: `tests/genres/lastfm-map.test.ts`

**Interfaces:**
- Consumes: `normalizeTag`, `GenreSuggestion`
- Produces: `export const NON_GENRE_TAGS: ReadonlySet<string>` and `export function mapTopTags(payload: unknown): GenreSuggestion[]`

The denylist, after normalization, is `#seen_live`, `#favorites`, `#favourites`, `#favorite`, `#favourite`, `#awesome`, `#all`, `#spotify`, `#under_2000_listeners`, `#check_this`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { mapTopTags } from "../../src/genres/lastfm/map";

describe("mapTopTags", () => {
  it("drops non-genre tags and merges names that canonicalize together", () => {
    const suggestions = mapTopTags({
      toptags: {
        tag: [
          { name: "seen live", count: 100 },
          { name: "post-punk", count: 40 },
          { name: "Post Punk", count: 15 },
          { name: "spotify", count: 20 },
        ],
      },
    });
    expect(suggestions).toEqual([{ tag: "#post_punk", weight: 55 }]);
  });

  it("returns nothing for an error payload", () => {
    expect(mapTopTags({ error: 6, message: "missing" })).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/genres/lastfm-map.test.ts`

Expected: FAIL with `mapTopTags` not defined

- [ ] **Step 3: Write minimal implementation**

```ts
import type { GenreSuggestion } from "../types";
import { normalizeTag } from "../../tags/normalize";

export const NON_GENRE_TAGS = new Set([
  "#seen_live",
  "#favorites",
  "#favourites",
  "#favorite",
  "#favourite",
  "#awesome",
  "#all",
  "#spotify",
  "#under_2000_listeners",
  "#check_this",
]);

export function mapTopTags(payload: unknown): GenreSuggestion[] {
  if (!payload || typeof payload !== "object" || !("toptags" in payload)) return [];
  const raw = (payload as { toptags?: { tag?: unknown } }).toptags?.tag;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const weights = new Map<string, number>();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const name = "name" in entry ? String(entry.name) : "";
    const count = "count" in entry ? Number(entry.count) : 0;
    const tag = normalizeTag(name);
    if (!tag || NON_GENRE_TAGS.has(tag)) continue;
    weights.set(tag, (weights.get(tag) ?? 0) + (Number.isFinite(count) ? count : 0));
  }
  return [...weights.entries()].map(([tag, weight]) => ({ tag, weight }));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/genres/lastfm-map.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/genres/lastfm/map.ts tests/genres/lastfm-map.test.ts
git commit -m "$(cat <<'EOF'
feat: map genre-source tags and drop non-genre names

EOF
)"
```

---

### Task 6: Scan orchestration

**Files:**
- Create: `src/app/scan.ts`, `tests/helpers/memory.ts`, `tests/helpers/library.ts`
- Test: `tests/app/scan.test.ts`

**Interfaces:**
- Consumes: `LibraryProvider`, `GenreSource`, `TagMemory`, `resolveItem`, `buildPlan`
- Produces:

```ts
export interface ScanContext {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: Map<string, Set<string>>;
}

export function scanPlaylist(input: {
  provider: LibraryProvider;
  genres: GenreSource;
  memory: TagMemory;
  sourcePlaylistId: string;
}): Promise<ScanContext>;
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import { scanPlaylist } from "../../src/app/scan";
import type { GenreSource } from "../../src/genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import type { TagMemory } from "../../src/memory/types";

function memory(groupTags: TagMemory["getGroup"] extends never ? never : unknown[] = []): TagMemory {
  const groups = groupTags as Array<{ providerId: string; artistIds: string[]; tags: string[]; updatedAt: string }>;
  return {
    async getArtist() { return null; },
    async getGroup(_providerId, artistIds) {
      return groups.find((group) => group.artistIds.join() === [...artistIds].sort().join()) ?? null;
    },
    async getTrack() { return null; },
    async saveArtist() {},
    async saveGroup() {},
    async saveTrack() {},
    async replaceAll() {},
    async exportAll() { return { version: 1, artistTags: [], groupTags: [], trackTags: [] }; },
  };
}

const track: LibraryItem = {
  id: "t1",
  name: "Song",
  kind: "track",
  artists: [{ id: "a", name: "Artist" }],
};

describe("scanPlaylist", () => {
  it("does not ask the genre source when the group is already saved", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#pop", weight: 1 }]);
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => true, getArtistTags };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      async getAccount() { return null; },
      async connect() {},
      async disconnect() {},
      async listPlaylists() { return []; },
      async getItems() { return [track]; },
      async createPlaylist(input) { return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true }; },
      async addTracks() {},
    };
    const context = await scanPlaylist({
      provider,
      genres,
      memory: memory([{ providerId: "library", artistIds: ["a"], tags: ["#post_punk"], updatedAt: "t" }]),
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).not.toHaveBeenCalled();
    expect(context.plan.rows[0]?.tags).toEqual(["#post_punk"]);
  });

  it("asks the genre source when an artist is new and keeps scanning if it throws", async () => {
    const genres: GenreSource = {
      id: "genres",
      label: "Genres",
      isConfigured: () => true,
      async getArtistTags() { throw new Error("down"); },
    };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      async getAccount() { return null; },
      async connect() {},
      async disconnect() {},
      async listPlaylists() { return [{ id: "dest", name: "Dest", description: "#post_punk", trackCount: 0, canAddTracks: true } satisfies PlaylistSummary]; },
      async getItems(id) { return id === "source" ? [track] : []; },
      async createPlaylist(input) { return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true }; },
      async addTracks() {},
    };
    const context = await scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source" });
    expect(context.plan.rows[0]?.state).toBe("ask");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/app/scan.test.ts`

Expected: FAIL with `scanPlaylist` not defined

- [ ] **Step 3: Write minimal implementation**

Write `src/app/scan.ts` from the code block titled “Implementation of `scanPlaylist` to copy”, which follows this task’s commit. Write it before running Step 4, and commit only after the test passes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/app/scan.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/scan.ts tests/app/scan.test.ts
git commit -m "$(cat <<'EOF'
feat: scan a playlist and resolve tags before any write

EOF
)"
```

Implementation of `scanPlaylist` to copy:

```ts
import type { GenreSource, GenreSuggestion } from "../genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../library/types";
import type { TagMemory } from "../memory/types";
import { buildPlan, type ItemDecision, type Plan } from "../plan/build";
import { resolveItem } from "../tags/resolve";

export interface ScanContext {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: Map<string, Set<string>>;
}

async function loadRecords(memory: TagMemory, providerId: string, item: LibraryItem) {
  const artistIds = [...new Set(item.artists.map((artist) => artist.id).filter(Boolean))].sort();
  const savedArtists = [];
  for (const artistId of artistIds) {
    const record = await memory.getArtist(providerId, artistId);
    if (record) savedArtists.push(record);
  }
  return {
    group: artistIds.length > 0 ? await memory.getGroup(providerId, artistIds) : null,
    savedArtists,
    track: artistIds.length === 0 && item.id ? await memory.getTrack(providerId, item.id) : null,
  };
}

export async function scanPlaylist(input: {
  provider: LibraryProvider;
  genres: GenreSource;
  memory: TagMemory;
  sourcePlaylistId: string;
}): Promise<ScanContext> {
  const items = await input.provider.getItems(input.sourcePlaylistId);
  const playlists = await input.provider.listPlaylists();
  const trackIdsByPlaylist = new Map<string, Set<string>>();
  for (const playlist of playlists) {
    if (!playlist.canAddTracks || playlist.id === input.sourcePlaylistId) continue;
    const playlistItems = await input.provider.getItems(playlist.id);
    trackIdsByPlaylist.set(
      playlist.id,
      new Set(playlistItems.filter((item) => item.kind === "track" && item.id).map((item) => item.id)),
    );
  }
  const pending: LibraryItem[] = [];
  const entries: Array<{ item: LibraryItem; decision: ItemDecision }> = [];
  for (const item of items) {
    if (item.kind !== "track") {
      entries.push({ item, decision: { status: "skipped", reason: item.kind } });
      continue;
    }
    const records = await loadRecords(input.memory, input.provider.id, item);
    const resolution = resolveItem({ ...records, item, genreByArtistId: new Map() });
    if (resolution.status === "ready") entries.push({ item, decision: { status: "ready", tags: resolution.tags } });
    else {
      pending.push(item);
      entries.push({ item, decision: { status: "ask", suggestions: [] } });
    }
  }
  const byName = new Map<string, GenreSuggestion[]>();
  if (pending.length > 0 && input.genres.isConfigured()) {
    for (const name of new Set(pending.flatMap((item) => item.artists.map((artist) => artist.name)))) {
      try {
        byName.set(name, await input.genres.getArtistTags(name));
      } catch {
        byName.set(name, []);
      }
    }
  }
  for (const entry of entries) {
    if (!pending.includes(entry.item)) continue;
    const records = await loadRecords(input.memory, input.provider.id, entry.item);
    const genreByArtistId = new Map(entry.item.artists.map((artist) => [artist.id, byName.get(artist.name) ?? []]));
    const resolution = resolveItem({ ...records, item: entry.item, genreByArtistId });
    entry.decision = resolution.status === "ready"
      ? { status: "ready", tags: resolution.tags }
      : { status: "ask", suggestions: resolution.suggestions };
  }
  return {
    plan: buildPlan({ sourcePlaylistId: input.sourcePlaylistId, entries, playlists, trackIdsByPlaylist }),
    playlists,
    trackIdsByPlaylist,
  };
}
```

---

### Task 7: Confirm, apply, and retry

**Files:**
- Create: `src/plan/apply.ts`
- Test: `tests/plan/apply.test.ts`

**Interfaces:**
- Consumes: `LibraryProvider`, `Plan`, `buildPlan`, `decisionsFromPlan`, `destinationSignature`
- Produces:

```ts
export interface ApplyResult {
  created: Array<{ tag: string; playlistId: string; name: string }>;
  added: Array<{ playlistId: string; trackIds: string[] }>;
  alreadyPresent: Array<{ playlistId: string; trackIds: string[] }>;
  failed: Array<{ tag?: string; playlistId?: string; trackIds: string[]; message: string }>;
}

export function confirmAndApply(input: {
  provider: LibraryProvider;
  plan: Plan;
}): Promise<{ status: "stale"; plan: Plan } | { status: "applied"; result: ApplyResult }>;

export function retryFailed(input: {
  provider: LibraryProvider;
  plan: Plan;
  failed: ApplyResult["failed"];
}): Promise<ApplyResult>;
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import type { LibraryProvider } from "../../src/library/types";
import { confirmAndApply } from "../../src/plan/apply";
import type { Plan } from "../../src/plan/build";

function provider(playlists: LibraryProvider["listPlaylists"] extends () => Promise<infer T> ? T : never): {
  provider: LibraryProvider;
  createPlaylist: ReturnType<typeof vi.fn>;
  addTracks: ReturnType<typeof vi.fn>;
} {
  const createPlaylist = vi.fn(async (input: { name: string; description: string; isPublic: boolean }) => ({
    id: `created-${input.description}`,
    name: input.name,
    description: input.description,
    trackCount: 0,
    canAddTracks: true,
  }));
  const addTracks = vi.fn(async () => {});
  return {
    createPlaylist,
    addTracks,
    provider: {
      id: "library",
      label: "Library",
      async getAccount() { return null; },
      async connect() {},
      async disconnect() {},
      listPlaylists: async () => playlists,
      async getItems() { return []; },
      createPlaylist,
      addTracks,
    },
  };
}

const plan: Plan = {
  sourcePlaylistId: "source",
  creates: [{ tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false }],
  rows: [
    {
      key: "t1",
      item: { id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "A" }] },
      state: "ready",
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [{ kind: "create", tag: "#post_punk", name: "Post Punk" }],
    },
  ],
};

describe("confirmAndApply", () => {
  it("returns to the plan without writes when destinations changed", async () => {
    const library = provider([
      { id: "dest", name: "Dest", description: "#post_punk", trackCount: 1, canAddTracks: true },
    ]);
    const result = await confirmAndApply({ provider: library.provider, plan });
    expect(result.status).toBe("stale");
    expect(library.createPlaylist).not.toHaveBeenCalled();
    expect(library.addTracks).not.toHaveBeenCalled();
  });

  it("creates a private playlist and never writes the source", async () => {
    const library = provider([]);
    const result = await confirmAndApply({ provider: library.provider, plan });
    expect(result.status).toBe("applied");
    expect(library.createPlaylist).toHaveBeenCalledWith({
      name: "Post Punk",
      description: "#post_punk",
      isPublic: false,
    });
    expect(library.addTracks).toHaveBeenCalledWith("created-#post_punk", ["t1"]);
    expect(library.addTracks).not.toHaveBeenCalledWith("source", expect.anything());
  });

  it("continues other tags when one create fails", async () => {
    const failing: Plan = {
      sourcePlaylistId: "source",
      creates: [
        { tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false },
        { tag: "#hip_hop", name: "Hip Hop", description: "#hip_hop", isPublic: false },
      ],
      rows: [
        {
          key: "t1",
          item: { id: "t1", name: "Song", kind: "track", artists: [] },
          state: "ready",
          tags: ["#post_punk", "#hip_hop"],
          suggestions: [],
          destinations: [
            { kind: "create", tag: "#post_punk", name: "Post Punk" },
            { kind: "create", tag: "#hip_hop", name: "Hip Hop" },
          ],
        },
      ],
    };
    const library = provider([]);
    library.createPlaylist.mockImplementation(async (input: { description: string; name: string; isPublic: boolean }) => {
      if (input.description === "#hip_hop") throw new Error("nope");
      return { id: "created-post", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
    });
    const result = await confirmAndApply({ provider: library.provider, plan: failing });
    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.result.failed.map((failure) => failure.tag)).toEqual(["#hip_hop"]);
    expect(library.addTracks).toHaveBeenCalledWith("created-post", ["t1"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/plan/apply.test.ts`

Expected: FAIL with `confirmAndApply` not defined

- [ ] **Step 3: Write minimal implementation**

`src/plan/apply.ts`

```ts
import type { LibraryProvider } from "../library/types";
import { buildPlan, decisionsFromPlan, destinationSignature, type Plan } from "./build";

export interface ApplyResult {
  created: Array<{ tag: string; playlistId: string; name: string }>;
  added: Array<{ playlistId: string; trackIds: string[] }>;
  alreadyPresent: Array<{ playlistId: string; trackIds: string[] }>;
  failed: Array<{ tag?: string; playlistId?: string; trackIds: string[]; message: string }>;
}

function idsForCreate(plan: Plan, tag: string): string[] {
  return plan.rows
    .filter((row) => row.destinations.some((destination) => destination.kind === "create" && destination.tag === tag))
    .map((row) => row.item.id)
    .filter(Boolean);
}

export async function applyPlan(provider: LibraryProvider, plan: Plan): Promise<ApplyResult> {
  const result: ApplyResult = { created: [], added: [], alreadyPresent: [], failed: [] };
  const createdByTag = new Map<string, string>();
  for (const create of plan.creates) {
    try {
      const playlist = await provider.createPlaylist({ name: create.name, description: create.description, isPublic: false });
      createdByTag.set(create.tag, playlist.id);
      result.created.push({ tag: create.tag, playlistId: playlist.id, name: playlist.name });
    } catch (error) {
      result.failed.push({
        tag: create.tag,
        trackIds: idsForCreate(plan, create.tag),
        message: error instanceof Error ? error.message : "Create failed",
      });
    }
  }
  const adds = new Map<string, Set<string>>();
  for (const row of plan.rows) {
    if (!row.item.id || row.state === "skipped") continue;
    for (const destination of row.destinations) {
      if (destination.kind === "existing") {
        if (destination.playlistId === plan.sourcePlaylistId) continue;
        if (destination.alreadyPresent) {
          const existing = result.alreadyPresent.find((entry) => entry.playlistId === destination.playlistId);
          if (existing) existing.trackIds.push(row.item.id);
          else result.alreadyPresent.push({ playlistId: destination.playlistId, trackIds: [row.item.id] });
          continue;
        }
        const set = adds.get(destination.playlistId) ?? new Set<string>();
        set.add(row.item.id);
        adds.set(destination.playlistId, set);
      } else {
        const playlistId = createdByTag.get(destination.tag);
        if (!playlistId || playlistId === plan.sourcePlaylistId) continue;
        const set = adds.get(playlistId) ?? new Set<string>();
        set.add(row.item.id);
        adds.set(playlistId, set);
      }
    }
  }
  for (const [playlistId, ids] of adds) {
    if (playlistId === plan.sourcePlaylistId) continue;
    const trackIds = [...ids];
    try {
      await provider.addTracks(playlistId, trackIds);
      result.added.push({ playlistId, trackIds });
    } catch (error) {
      result.failed.push({ playlistId, trackIds, message: error instanceof Error ? error.message : "Add failed" });
    }
  }
  return result;
}

async function refreshed(provider: LibraryProvider, plan: Plan): Promise<Plan> {
  const playlists = await provider.listPlaylists();
  const trackIdsByPlaylist = new Map<string, Set<string>>();
  for (const playlist of playlists) {
    if (!playlist.canAddTracks || playlist.id === plan.sourcePlaylistId) continue;
    const items = await provider.getItems(playlist.id);
    trackIdsByPlaylist.set(playlist.id, new Set(items.filter((item) => item.kind === "track" && item.id).map((item) => item.id)));
  }
  return buildPlan({
    sourcePlaylistId: plan.sourcePlaylistId,
    entries: decisionsFromPlan(plan),
    playlists,
    trackIdsByPlaylist,
    createNames: new Map(plan.creates.map((create) => [create.tag, create.name])),
  });
}

export async function confirmAndApply(input: {
  provider: LibraryProvider;
  plan: Plan;
}): Promise<{ status: "stale"; plan: Plan } | { status: "applied"; result: ApplyResult }> {
  const fresh = await refreshed(input.provider, input.plan);
  if (destinationSignature(fresh) !== destinationSignature(input.plan)) return { status: "stale", plan: fresh };
  return { status: "applied", result: await applyPlan(input.provider, fresh) };
}

export async function retryFailed(input: {
  provider: LibraryProvider;
  plan: Plan;
  failed: ApplyResult["failed"];
}): Promise<ApplyResult> {
  const failedTags = new Set(input.failed.filter((failure) => failure.tag && !failure.playlistId).map((failure) => failure.tag!));
  const narrowed: Plan = {
    ...input.plan,
    creates: input.plan.creates.filter((create) => failedTags.has(create.tag)),
    rows: input.plan.rows.map((row) => ({
      ...row,
      destinations: row.destinations.filter((destination) => destination.kind === "create" && failedTags.has(destination.tag)),
    })),
  };
  const created = await applyPlan(input.provider, narrowed);
  for (const failure of input.failed) {
    if (!failure.playlistId) continue;
    const present = new Set((await input.provider.getItems(failure.playlistId)).map((item) => item.id));
    const trackIds = failure.trackIds.filter((id) => !present.has(id));
    if (trackIds.length === 0 || failure.playlistId === input.plan.sourcePlaylistId) continue;
    try {
      await input.provider.addTracks(failure.playlistId, trackIds);
      created.added.push({ playlistId: failure.playlistId, trackIds });
    } catch (error) {
      created.failed.push({
        playlistId: failure.playlistId,
        trackIds,
        message: error instanceof Error ? error.message : "Add failed",
      });
    }
  }
  return created;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/plan/apply.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/plan/apply.ts tests/plan/apply.test.ts
git commit -m "$(cat <<'EOF'
feat: confirm playlist writes and retry only failed work

EOF
)"
```

---

### Task 8: Spotify PKCE, payload mapping, and batches

**Files:**
- Create: `src/library/spotify/pkce.ts`, `src/library/spotify/map.ts`
- Test: `tests/library/spotify/pkce.test.ts`, `tests/library/spotify/map.test.ts`

**Interfaces:**
- Consumes: nothing outside this module
- Produces: `createVerifier(bytes: Uint8Array): string`, `createChallenge(verifier: string): Promise<string>`, `mapPlaylist(raw: unknown, currentUserId: string): PlaylistSummary`, `mapItem(raw: unknown): LibraryItem | null`, `chunk<T>(items: T[], size: number): T[][]`

- [ ] **Step 1: Write the failing tests**

`tests/library/spotify/pkce.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { createChallenge, createVerifier } from "../../../src/library/spotify/pkce";

describe("pkce", () => {
  it("builds an S256 challenge without padding", async () => {
    const verifier = createVerifier(new Uint8Array(64).fill(10));
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(await createChallenge("a".repeat(43))).toBe("ZtNPunH49FD35FWYhT5Tv8I7vRKQJ8uxMaL0_9eHjNA");
  });
});
```

`tests/library/spotify/map.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { chunk, mapItem, mapPlaylist } from "../../../src/library/spotify/map";

describe("spotify payloads", () => {
  it("maps a playlist the user can change", () => {
    expect(mapPlaylist({
      id: "p1",
      name: "Post Punk",
      description: "Keep #post-punk",
      tracks: { total: 2 },
      owner: { id: "me" },
      collaborative: false,
    }, "me").canAddTracks).toBe(true);
  });

  it("maps a collaborative playlist the user does not own", () => {
    expect(mapPlaylist({
      id: "p2",
      name: "Shared",
      description: null,
      owner: { id: "other" },
      collaborative: true,
    }, "me").canAddTracks).toBe(true);
  });

  it("maps tracks, episodes, and local files", () => {
    expect(mapItem({ track: { id: "t1", name: "Song", type: "track", is_local: false, artists: [{ id: "a", name: "A" }] } })?.kind).toBe("track");
    expect(mapItem({ track: { id: "e1", name: "Talk", type: "episode", is_local: false, artists: [] } })?.kind).toBe("episode");
    expect(mapItem({ track: { id: null, name: "Local", type: "track", is_local: true, artists: [] } })?.kind).toBe("local");
  });

  it("splits adds into batches of 100", () => {
    expect(chunk(Array.from({ length: 101 }, (_, index) => index), 100)).toEqual([
      Array.from({ length: 100 }, (_, index) => index),
      [100],
    ]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/library/spotify/pkce.test.ts tests/library/spotify/map.test.ts`

Expected: FAIL with missing modules

- [ ] **Step 3: Write minimal implementation**

Write `src/library/spotify/pkce.ts` and `src/library/spotify/map.ts` from the two code blocks that follow this task’s commit. Write them before running Step 4, and commit only after the tests pass.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/library/spotify/pkce.test.ts tests/library/spotify/map.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/library/spotify tests/library/spotify
git commit -m "$(cat <<'EOF'
feat: map library payloads and build PKCE challenges

EOF
)"
```

`pkce.ts`:

```ts
const CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

export function createVerifier(bytes: Uint8Array): string {
  return [...bytes].map((byte) => CHARSET[byte % CHARSET.length]).join("");
}

export async function createChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
```

`map.ts`:

```ts
import type { LibraryItem, PlaylistSummary } from "../types";

export function mapPlaylist(raw: unknown, currentUserId: string): PlaylistSummary {
  const playlist = raw as {
    id: string;
    name: string;
    description?: string | null;
    tracks?: { total?: number };
    owner?: { id?: string };
    collaborative?: boolean;
  };
  return {
    id: playlist.id,
    name: playlist.name,
    description: playlist.description ?? "",
    trackCount: playlist.tracks?.total ?? null,
    canAddTracks: playlist.owner?.id === currentUserId || playlist.collaborative === true,
  };
}

export function mapItem(raw: unknown): LibraryItem | null {
  const container = raw as { track?: unknown };
  const track = (container.track ?? raw) as {
    id?: string | null;
    name?: string;
    type?: string;
    is_local?: boolean;
    artists?: Array<{ id?: string; name?: string }>;
  } | null;
  if (!track) return null;
  const kind = track.is_local ? "local" : track.type === "episode" ? "episode" : "track";
  return {
    id: track.id ?? "",
    name: track.name ?? "",
    kind,
    artists: (track.artists ?? []).filter((artist) => artist.id).map((artist) => ({ id: artist.id!, name: artist.name ?? artist.id! })),
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) batches.push(items.slice(index, index + size));
  return batches;
}
```

---

### Task 9: Spotify library provider

**Files:**
- Create: `src/library/spotify/library.ts`
- Test: `tests/library/spotify/library.test.ts`

**Interfaces:**
- Consumes: `createVerifier`, `createChallenge`, `mapPlaylist`, `mapItem`, `chunk`, `LibraryProvider`, `LibrarySetup`
- Produces: `createSpotifyLibrary(deps): LibraryProvider & LibrarySetup` with `id` `spotify` and `label` `Spotify`

Deps are `{ fetch, storage, session, redirectUri, sleep, randomBytes, navigate, readLocation }`. `storage` holds the client id and tokens. `session` holds the PKCE verifier and OAuth state. `addTracks` sends `uris` of the form `spotify:track:{id}` in batches of 100. A 429 waits for `Retry-After` seconds, or 1, 2, 4, 8, and 16 seconds when the header is missing, at most 5 waits. `setClientId` with a different value clears tokens. `disconnect` clears tokens and keeps no tag memory of its own. Scopes are `user-read-private playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public`. Token URL is `https://accounts.spotify.com/api/token`. Authorize URL is `https://accounts.spotify.com/authorize`. API base is `https://api.spotify.com/v1`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import { createSpotifyLibrary } from "../../../src/library/spotify/library";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } as Storage;
}

describe("createSpotifyLibrary", () => {
  it("retries a rate limit and then batches track adds", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls += 1;
      if (url.includes("/tracks") && calls === 1) return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      if (url.endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      if (url.includes("/me/playlists") && !url.includes("?")) return Response.json({ id: "created", name: "Post Punk", description: "#post_punk" });
      if (url.includes("/playlists/p1/tracks") && url.includes("uris")) return Response.json({});
      return Response.json({ items: [], next: null });
    });
    const library = createSpotifyLibrary({
      fetch: fetchMock,
      storage: storage(),
      session: storage(),
      redirectUri: "http://localhost/callback",
      sleep: async (ms) => { sleeps.push(ms); },
      randomBytes: () => new Uint8Array(32).fill(3),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setClientId("client");
    await library.addTracks("p1", Array.from({ length: 101 }, (_, index) => `t${index}`));
    const addCalls = fetchMock.mock.calls.filter((call) => String(call[0]).includes("/playlists/p1/tracks"));
    expect(addCalls.length).toBeGreaterThanOrEqual(3);
    expect(sleeps).toEqual([0]);
  });

  it("clears the session when the client id changes", async () => {
    const tokens = storage();
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: tokens,
      session: storage(),
      redirectUri: "http://localhost/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(32),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setClientId("one");
    tokens.setItem("genre-box.spotify.tokens", "{}");
    library.setClientId("two");
    expect(tokens.getItem("genre-box.spotify.tokens")).toBeNull();
    expect(await library.getAccount()).toBeNull();
  });
});
```

The add test must stub a valid access token in storage before `addTracks`, or `addTracks` refreshes. Put `{ "access_token": "token", "refresh_token": "refresh", "expires_at": 9_999_999_999_999 }` under `genre-box.spotify.tokens` before the call. The implementation reads that key.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/library/spotify/library.test.ts`

Expected: FAIL with `createSpotifyLibrary` not defined

- [ ] **Step 3: Write minimal implementation**

`src/library/spotify/library.ts` exports `createSpotifyLibrary`. Token storage key is `genre-box.spotify.tokens`. Client id key is `genre-box.spotify.client-id`. Session keys are `genre-box.spotify.verifier` and `genre-box.spotify.state`.

```ts
import type { LibraryAccount, LibraryProvider, LibrarySetup } from "../types";
import { chunk, mapItem, mapPlaylist } from "./map";
import { createChallenge, createVerifier } from "./pkce";

const TOKEN_KEY = "genre-box.spotify.tokens";
const CLIENT_KEY = "genre-box.spotify.client-id";
const VERIFIER_KEY = "genre-box.spotify.verifier";
const STATE_KEY = "genre-box.spotify.state";
const SCOPES = "user-read-private playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public";
const WAITS = [1, 2, 4, 8, 16];

interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export function createSpotifyLibrary(deps: {
  fetch: typeof fetch;
  storage: Storage;
  session: Storage;
  redirectUri: string;
  sleep: (ms: number) => Promise<void>;
  randomBytes: () => Uint8Array;
  navigate: (url: string) => void;
  readLocation: () => { search: string };
}): LibraryProvider & LibrarySetup {
  let userId = "";
  const readTokens = (): Tokens | null => {
    const raw = deps.storage.getItem(TOKEN_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Tokens;
    } catch {
      return null;
    }
  };
  const writeTokens = (tokens: Tokens | null) => {
    if (tokens) deps.storage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    else deps.storage.removeItem(TOKEN_KEY);
  };
  async function request(url: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
    const tokens = readTokens();
    const headers = new Headers(init.headers);
    if (tokens?.access_token) headers.set("Authorization", `Bearer ${tokens.access_token}`);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const response = await deps.fetch(url, { ...init, headers });
    if (response.status !== 429 || attempt >= 5) return response;
    const header = response.headers.get("Retry-After");
    const seconds = header ? Number(header) : (WAITS[attempt] ?? 16);
    await deps.sleep((Number.isFinite(seconds) ? seconds : WAITS[attempt] ?? 16) * 1000);
    return request(url, init, attempt + 1);
  }
  async function page<T>(url: string, map: (value: unknown) => T | null): Promise<T[]> {
    const values: T[] = [];
    let next: string | null = url;
    while (next) {
      const response = await request(next);
      if (!response.ok) throw new Error(`Library request failed (${response.status})`);
      const body = (await response.json()) as { items?: unknown[]; next?: string | null };
      for (const item of body.items ?? []) {
        const mapped = map(item);
        if (mapped) values.push(mapped);
      }
      next = body.next ?? null;
    }
    return values;
  }
  const library: LibraryProvider & LibrarySetup = {
    id: "spotify",
    label: "Spotify",
    redirectUri: deps.redirectUri,
    getClientId: () => deps.storage.getItem(CLIENT_KEY),
    setClientId(value) {
      if (deps.storage.getItem(CLIENT_KEY) !== value) writeTokens(null);
      if (value) deps.storage.setItem(CLIENT_KEY, value);
      else deps.storage.removeItem(CLIENT_KEY);
    },
    async disconnect() {
      writeTokens(null);
    },
    async connect() {
      const clientId = deps.storage.getItem(CLIENT_KEY);
      if (!clientId) return;
      const verifier = createVerifier(deps.randomBytes());
      const state = createVerifier(deps.randomBytes());
      deps.session.setItem(VERIFIER_KEY, verifier);
      deps.session.setItem(STATE_KEY, state);
      const challenge = await createChallenge(verifier);
      const url = new URL("https://accounts.spotify.com/authorize");
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("redirect_uri", deps.redirectUri);
      url.searchParams.set("state", state);
      url.searchParams.set("scope", SCOPES);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("code_challenge", challenge);
      deps.navigate(url.toString());
    },
    async getAccount(): Promise<LibraryAccount | null> {
      const params = new URLSearchParams(deps.readLocation().search);
      const code = params.get("code");
      const state = params.get("state");
      if (code && state && state === deps.session.getItem(STATE_KEY)) {
        const verifier = deps.session.getItem(VERIFIER_KEY);
        const clientId = deps.storage.getItem(CLIENT_KEY);
        if (verifier && clientId) {
          const response = await deps.fetch("https://accounts.spotify.com/api/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: clientId,
              grant_type: "authorization_code",
              code,
              redirect_uri: deps.redirectUri,
              code_verifier: verifier,
            }),
          });
          if (response.ok) {
            const json = (await response.json()) as { access_token: string; refresh_token: string; expires_in: number };
            writeTokens({
              access_token: json.access_token,
              refresh_token: json.refresh_token,
              expires_at: Date.now() + json.expires_in * 1000,
            });
          }
        }
      }
      const tokens = readTokens();
      if (!tokens) return null;
      const response = await request("https://api.spotify.com/v1/me");
      if (!response.ok) return null;
      const body = (await response.json()) as { id: string; display_name?: string };
      userId = body.id;
      return { providerId: "spotify", providerLabel: "Spotify", userLabel: body.display_name || body.id };
    },
    async listPlaylists() {
      if (!userId) await this.getAccount();
      return page("https://api.spotify.com/v1/me/playlists", (item) => mapPlaylist(item, userId));
    },
    async getItems(playlistId) {
      const items = await page(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, (item) => mapItem(item));
      return items;
    },
    async createPlaylist(input) {
      const response = await request("https://api.spotify.com/v1/me/playlists", {
        method: "POST",
        body: JSON.stringify({ name: input.name, description: input.description, public: input.isPublic }),
      });
      if (!response.ok) throw new Error(`Create failed (${response.status})`);
      if (!userId) await this.getAccount();
      return mapPlaylist(await response.json(), userId);
    },
    async addTracks(playlistId, trackIds) {
      for (const batch of chunk(trackIds, 100)) {
        const response = await request(`https://api.spotify.com/v1/playlists/${playlistId}/tracks`, {
          method: "POST",
          body: JSON.stringify({ uris: batch.map((id) => `spotify:track:${id}`) }),
        });
        if (!response.ok) throw new Error(`Add failed (${response.status})`);
      }
    },
  };
  return library;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/library/spotify/library.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/library/spotify/library.ts tests/library/spotify/library.test.ts
git commit -m "$(cat <<'EOF'
feat: add the Spotify library provider

EOF
)"
```

---

### Task 10: Last.fm genre source

**Files:**
- Create: `src/genres/lastfm/source.ts`
- Test: `tests/genres/lastfm-source.test.ts`

**Interfaces:**
- Consumes: `mapTopTags`, `GenreSource`, `GenreSetup`
- Produces: `createLastFmSource(deps): GenreSource & GenreSetup` with `id` `lastfm` and `label` `Last.fm`

The key is stored at `genre-box.lastfm.key`. `getArtistTags` requests `https://ws.audioscrobbler.com/2.0/?method=artist.getTopTags&artist=${encodeURIComponent(name)}&api_key=${key}&format=json`. A missing key returns `[]` and does not fetch. A failed response or thrown fetch returns `[]`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import { createLastFmSource } from "../../src/genres/lastfm/source";

describe("createLastFmSource", () => {
  it("returns no suggestions without a key and does not fetch", async () => {
    const fetchMock = vi.fn();
    const source = createLastFmSource({ fetch: fetchMock, storage: localStorage });
    localStorage.clear();
    expect(source.isConfigured()).toBe(false);
    expect(await source.getArtistTags("Artist")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a successful payload", async () => {
    const fetchMock = vi.fn(async () => Response.json({ toptags: { tag: [{ name: "post-punk", count: 3 }] } }));
    const source = createLastFmSource({ fetch: fetchMock, storage: localStorage });
    source.setApiKey("key");
    expect(await source.getArtistTags("Artist")).toEqual([{ tag: "#post_punk", weight: 3 }]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/genres/lastfm-source.test.ts`

Expected: FAIL with `createLastFmSource` not defined

- [ ] **Step 3: Write minimal implementation**

```ts
import type { GenreSetup, GenreSource, GenreSuggestion } from "../types";
import { mapTopTags } from "./map";

const KEY = "genre-box.lastfm.key";

export function createLastFmSource(deps: { fetch: typeof fetch; storage: Storage }): GenreSource & GenreSetup {
  return {
    id: "lastfm",
    label: "Last.fm",
    isConfigured: () => Boolean(deps.storage.getItem(KEY)),
    getApiKey: () => deps.storage.getItem(KEY),
    setApiKey: (value) => {
      if (value) deps.storage.setItem(KEY, value);
      else deps.storage.removeItem(KEY);
    },
    async getArtistTags(artistName) {
      const key = deps.storage.getItem(KEY);
      if (!key) return [];
      try {
        const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getTopTags&artist=${encodeURIComponent(artistName)}&api_key=${encodeURIComponent(key)}&format=json`;
        const response = await deps.fetch(url);
        if (!response.ok) return [];
        return mapTopTags(await response.json());
      } catch {
        return [];
      }
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/genres/lastfm-source.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/genres/lastfm/source.ts tests/genres/lastfm-source.test.ts
git commit -m "$(cat <<'EOF'
feat: look up artist genres from the configured source

EOF
)"
```

---

### Task 11: App controller and screens

**Files:**
- Create: `src/app/controller.ts`, `src/ui/App.tsx`, `src/ui/styles.css`
- Modify: `src/main.tsx`
- Test: `tests/ui/app.test.tsx`

**Interfaces:**
- Consumes: `scanPlaylist`, `confirmAndApply`, `retryFailed`, `recordsForChoice`, `buildPlan`, `decisionsFromPlan`, `parseMemoryFile`, `TagMemory`, `LibraryProvider`, `LibrarySetup`, `GenreSource`, `GenreSetup`
- Produces: `AppController` and `<App controller={...} />`. `main.tsx` still renders the placeholder until Task 12 wires the real providers. This task’s test constructs a fake controller.

`AppController` methods:

```ts
export interface AppController {
  libraryLabel: string;
  genreLabel: string;
  redirectUri: string;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getClientId(): string | null;
  setClientId(value: string): void;
  getGenreKey(): string | null;
  setGenreKey(value: string): void;
  exportMemory(): Promise<MemoryFile>;
  importMemory(value: unknown): Promise<void>;
  loadDraft(): Promise<Plan | null>;
  discardDraft(): Promise<void>;
  scan(sourcePlaylistId: string): Promise<Plan>;
  saveRow(rowKey: string, tags: string[]): Promise<Plan>;
  renameCreate(tag: string, name: string): Promise<Plan>;
  confirm(): Promise<{ status: "stale"; plan: Plan } | { status: "applied"; result: ApplyResult }>;
  retry(): Promise<ApplyResult>;
}
```

Screens, in order, use only this controller:

1. Connect. If `getClientId()` is null, link to Settings. The button text is `Connect ${libraryLabel}`.
2. Playlists. Account label, playlist list, selected source, Settings, How it works, and Scan.
3. Settings. Client id field, redirect URI text, genre key field, export, and import. Import calls `parseMemoryFile` only after the user confirms replacement. A thrown parse leaves memory unchanged.
4. How it works. Four steps from the spec: hashtags in descriptions, read-only source, several tags per track, one confirmation and export. Show it the first time Playlists opens (`localStorage` key `genre-box.how-it-works-seen`) and from a button afterward.
5. Scan. Progress text. No confirm control.
6. Plan. Counts and filters for ready, needs a choice, skipped, and playlists to create. Tag chips, custom tag field, create name field, Already there, and Create. Confirm is disabled until every music row has a tag and `confirmCount(plan) > 0`. When `nothingToWrite(plan)`, show “These tracks are already in place.” Confirm’s label includes `confirmCount(plan)` and the sentence “The source playlist stays as it is.”
7. Result. Created, added, already present, and failed rows. Retry calls `retry()` when `failed.length > 0`.

Discard plan calls `discardDraft` and returns to Playlists. It does not call `disconnect` or import.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";

const controller = {
  libraryLabel: "Example Library",
  genreLabel: "Example Genres",
  redirectUri: "http://localhost/callback",
  async getAccount() { return null; },
  async connect() {},
  async disconnect() {},
  async listPlaylists() { return []; },
  getClientId: () => "client",
  setClientId: () => {},
  getGenreKey: () => null,
  setGenreKey: () => {},
  async exportMemory() { return { version: 1 as const, artistTags: [], groupTags: [], trackTags: [] }; },
  async importMemory() {},
  async loadDraft() { return null; },
  async discardDraft() {},
  async scan() { throw new Error("unused"); },
  async saveRow() { throw new Error("unused"); },
  async renameCreate() { throw new Error("unused"); },
  async confirm() { throw new Error("unused"); },
  async retry() { throw new Error("unused"); },
} satisfies AppController;

describe("App", () => {
  it("names the library from the controller", async () => {
    render(<App controller={controller} storageAvailable />);
    expect(await screen.findByRole("button", { name: "Connect Example Library" })).toBeTruthy();
  });

  it("blocks the app when local storage cannot remember tags", () => {
    render(<App controller={null} storageAvailable={false} />);
    expect(screen.getByText(/cannot remember tags/i)).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ui/app.test.tsx`

Expected: FAIL with `App` not defined

- [ ] **Step 3: Write minimal implementation**

`src/app/controller.ts` exports `AppController` and `createController`. The draft is JSON in `localStorage` under `genre-box.draft`. `saveRow` writes tag memory immediately through `recordsForChoice`, then rebuilds the plan. `importMemory` parses with `parseMemoryFile` before `replaceAll`. The UI asks the user to confirm before calling `importMemory`.

`src/ui/App.tsx` renders the blocked-storage message when `storageAvailable` is false: “This browser cannot remember tags, so scanning is unavailable.” Otherwise it shows Connect with the button name `Connect ${libraryLabel}` when there is no account. Playlists, Settings, How it works, Scan, Plan, and Result are the other screens. How it works uses these four steps: put hashtags such as `#post_punk` in a description; the source playlist is only read; a track can take several tags and is copied to every playlist that contains any of them; confirm once and move memory from Settings. It opens the first time Playlists is shown, using `genre-box.how-it-works-seen`, and again from a button. Plan confirm stays disabled until every non-skipped row has a tag and `confirmCount(plan) > 0`. `nothingToWrite(plan)` shows “These tracks are already in place.” The confirm label includes the count from `confirmCount` and the sentence “The source playlist stays as it is.”

`src/ui/styles.css`

```css
body { margin: 0; font-family: sans-serif; background: #111; color: #f5f5f5; }
main { max-width: 40rem; margin: 0 auto; padding: 1rem; display: grid; gap: 1rem; }
@media (min-width: 800px) { main { max-width: 60rem; } }
button, input { font: inherit; }
.row { display: grid; gap: 0.25rem; padding: 0.75rem 0; border-bottom: 1px solid #333; }
```

Leave `src/main.tsx` rendering `<p>Genre Box</p>` until Task 12.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/ui/app.test.tsx`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/controller.ts src/ui src/memory/db.ts src/main.tsx tests/ui/app.test.tsx
git commit -m "$(cat <<'EOF'
feat: add the review flow for genre playlist plans

EOF
)"
```

---

### Task 12: Composition root and installable shell

**Files:**
- Modify: `src/main.tsx`, `vite.config.ts`, `index.html`
- Create: `public/icon.svg`
- Test: `npm test` and `npm run build`

**Interfaces:**
- Consumes: `createController`, `createSpotifyLibrary`, `createLastFmSource`, `openMemory`
- Produces: the running app. `src/main.tsx` is the only importer of `src/library/spotify/library` and `src/genres/lastfm/source`.

- [ ] **Step 1: Write the failing build expectation**

`public/icon.svg`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#111111"/>
  <text x="32" y="42" text-anchor="middle" font-size="32" fill="#ffffff" font-family="sans-serif">#</text>
</svg>
```

Add the manifest through `vite-plugin-pwa` in `vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Genre Box",
        short_name: "Genre Box",
        start_url: "/",
        display: "standalone",
        background_color: "#111111",
        theme_color: "#111111",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
    }),
  ],
  test: { environment: "jsdom" },
});
```

`index.html` links `/icon.svg` as the icon.

`src/main.tsx`

```tsx
import { createRoot } from "react-dom/client";
import { createController } from "./app/controller";
import { createLastFmSource } from "./genres/lastfm/source";
import { createSpotifyLibrary } from "./library/spotify/library";
import { openMemory } from "./memory/db";
import { App } from "./ui/App";
import "./ui/styles.css";

const root = createRoot(document.getElementById("root")!);

try {
  const memory = await openMemory();
  const library = createSpotifyLibrary({
    fetch,
    storage: localStorage,
    session: sessionStorage,
    redirectUri: `${location.origin}/callback`,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    randomBytes: () => crypto.getRandomValues(new Uint8Array(64)),
    navigate: (url) => { location.assign(url); },
    readLocation: () => ({ search: location.search }),
  });
  const genres = createLastFmSource({ fetch, storage: localStorage });
  const controller = createController({ library, genres, memory, tutorialStorage: localStorage });
  root.render(<App controller={controller} storageAvailable />);
} catch {
  root.render(<App controller={null} storageAvailable={false} />);
}
```

- [ ] **Step 2: Run the full check**

Run: `npm test && npm run build`

Expected: all tests PASS, and the build emits the service worker and manifest. `grep -R "spotify" src --include='*.ts' --include='*.tsx' -i` lists files only under `src/library/spotify/` and the import line in `src/main.tsx`. The denylist string in `src/genres/lastfm/map.ts` may also match because it is a tag name.

- [ ] **Step 3: Commit**

```bash
git add src/main.tsx vite.config.ts index.html public/icon.svg
git commit -m "$(cat <<'EOF'
feat: install the app shell and wire the library providers

EOF
)"
```

---

## Manual checklist

With a development-mode Spotify application whose redirect URI is the site origin plus `/callback`:

- Log in through the button labeled with the library name.
- Put `#post_punk` in one existing writable playlist description.
- Scan a small source playlist that is not that playlist.
- Choose tags for a new artist, including two tags for one track.
- Edit the new playlist name, then confirm.
- Check the source playlist’s tracks and order are unchanged.
- Check the track landed in every playlist whose description contains any chosen tag, once.
- Scan again and see that artist group skip the question.
- Export memory, clear site data, import the file, and scan again without being asked.
- Open How it works from Playlists.
- Decline a second login and confirm tag memory is still there.

## Self-review

Spec coverage is mapped to tasks: tag text (1), resolution (2), planning (3), memory and import (4), genre mapping (5), scan (6), confirm and retry (7), Spotify mapping (8), Spotify session (9), Last.fm source (10), screens and tutorial (11), PWA shell (12). The source playlist is excluded in Task 3 and refused in Task 7. IndexedDB failure is the `storageAvailable={false}` screen in Task 11. Rate-limit waits live in Task 9.

Placeholder scan: no unfinished markers. Type names match across tasks: `Plan`, `ItemDecision`, `ApplyResult`, `TagMemory`, `scanPlaylist`, `confirmAndApply`, `createSpotifyLibrary`, `createLastFmSource`, `AppController`.
