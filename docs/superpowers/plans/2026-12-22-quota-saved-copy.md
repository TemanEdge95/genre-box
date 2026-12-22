# Quota Saved-Copy Work Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** While the library quota is remembered, Sort, Compare, and Move read only the playlists and tracks already saved on this device, and writes wait until the quota returns.

**Architecture:** A saved-only `LibraryProvider` serves the playlist cache and item cache and never calls the live library. The controller passes that provider into scan, compare, and move while `quotaRetryAt()` is set. Screens unlock those jobs, keep Confirm and Continue disabled, and show a distinct incomplete-copy error on a cache miss.

**Tech Stack:** TypeScript, React, Vitest, existing playlist and item caches in `localStorage`.

## Global Constraints

- While the app remembers a quota refusal, Sort, Compare, and Move read only the saved copy. They do not ask the library.
- If a needed playlist list, playlist, or track set is missing from that copy, the job stops and says the saved copy is incomplete. The library is not asked again.
- Confirm, leftover Continue, Reload playlists, and Reload genres stay disabled while the quota is remembered.
- Resume of an unfinished plan or review stays available.
- Opening the app still checks the quota once. A successful check clears the quota note, and the next Sort, Compare, or Move uses the live library again.
- Genre lookup during a saved Sort may still run. Those requests do not use the library quota.
- This change stays on the official library. It does not add another way to call the library after the quota is used up.
- Every visible sentence lives in `src/text/en.ts` and `src/text/ru.ts`.
- Do not commit unless the user asks.

---

### Task 1: Saved-only library

**Files:**
- Create: `src/app/saved-library.ts`
- Create: `tests/app/saved-library.test.ts`
- Modify: `src/text/en.ts`
- Modify: `src/text/ru.ts`

**Interfaces:**
- Consumes: `readPlaylistCache`, `cachedItemsFor`, `LibraryProvider`
- Produces: `SavedCopyIncompleteError`, `savedLibrary(library, storage): LibraryProvider`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import { savedLibrary, SavedCopyIncompleteError } from "../../src/app/saved-library";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

function storage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

const playlists: PlaylistSummary[] = [
  { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true, owned: true, revision: "s1" },
];
const items: LibraryItem[] = [{ id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "Ada" }] }];

function live(): LibraryProvider {
  return {
    id: "library",
    label: "Library",
    tagging: testTagging,
    brand: testBrand,
    getAccount: vi.fn(async () => null),
    checkQuota: vi.fn(async () => {}),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
    listPlaylists: vi.fn(async () => playlists),
    getItems: vi.fn(async () => items),
    createPlaylist: vi.fn(async () => playlists[0]!),
    addTracks: vi.fn(async () => {}),
    removeTracks: vi.fn(async () => {}),
  };
}

describe("savedLibrary", () => {
  it("returns the saved playlist list and tracks without calling the live library", async () => {
    const saved = storage();
    saved.setItem("genre-box.playlists", JSON.stringify(playlists));
    saved.setItem("genre-box.playlist-items", JSON.stringify({ source: { revision: "s1", items } }));
    const library = live();
    const reads = savedLibrary(library, saved);
    expect(await reads.listPlaylists()).toEqual(playlists);
    expect(await reads.getItems("source")).toEqual(items);
    expect(library.listPlaylists).not.toHaveBeenCalled();
    expect(library.getItems).not.toHaveBeenCalled();
  });

  it("raises SavedCopyIncompleteError when the playlist list was never saved", async () => {
    const library = live();
    await expect(savedLibrary(library, storage()).listPlaylists()).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(library.listPlaylists).not.toHaveBeenCalled();
  });

  it("raises SavedCopyIncompleteError when a playlist's tracks were never saved", async () => {
    const saved = storage();
    saved.setItem("genre-box.playlists", JSON.stringify(playlists));
    const library = live();
    await expect(savedLibrary(library, saved).getItems("source")).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(library.getItems).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/saved-library.test.ts`
Expected: FAIL because `src/app/saved-library.ts` does not exist.

- [ ] **Step 3: Write minimal implementation**

Add `savedCopyIncomplete` to both catalogs. Implement `SavedCopyIncompleteError` and `savedLibrary` so reads use the cache and writes also raise `SavedCopyIncompleteError` without calling the live library.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/saved-library.test.ts tests/text/messages.test.ts`
Expected: PASS

---

### Task 2: Controller uses the saved copy during a quota stop

**Files:**
- Modify: `src/app/controller.ts`
- Modify: `tests/app/light-loads.test.ts` or create `tests/app/quota-saved-copy.test.ts`

**Interfaces:**
- Consumes: `savedLibrary`, `SavedCopyIncompleteError`, `quotaRetryAt()`
- Produces: `scan`, `compare`, and `move` read through the saved-only library while the quota is remembered

- [ ] **Step 1: Write the failing test**

Seed playlist and item caches, set quota keys, call `scan("source")`, and expect the live `listPlaylists` / `getItems` not to have been called. Repeat for `compare` and `move`. A scan with no item cache rejects with `SavedCopyIncompleteError` and still does not call the live library. After `checkQuota` succeeds, a later scan calls the live library again.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/app/quota-saved-copy.test.ts`
Expected: FAIL because scan still calls the live library or throws `LibraryQuotaError`.

- [ ] **Step 3: Write minimal implementation**

Create `saved` once in `createController`. Add `jobLibrary()` that returns `saved` while `quotaRetryAt()` is set, otherwise the current light-load or live library. Use `jobLibrary()` in `scan`, `compare`, and `move`. Compare and move load the playlist list through `jobLibrary().listPlaylists()` while the quota is remembered, and raise `SavedCopyIncompleteError` when that list is missing. Do not pass the saved-only library into confirm, continue, retry, or reload genres.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/app/quota-saved-copy.test.ts tests/app/light-loads.test.ts tests/app/controller.test.ts`
Expected: PASS

---

### Task 3: Screens unlock Sort, Compare, and Move

**Files:**
- Modify: `src/ui/App.tsx`
- Modify: `tests/ui/app.test.tsx`

**Interfaces:**
- Consumes: `quotaRetryAt()`, `SavedCopyIncompleteError`
- Produces: enabled Scan/Compare/Move/Resume during a quota stop; disabled Confirm, Continue, Reload playlists, Reload genres

- [ ] **Step 1: Write the failing test**

Change the existing quota UI test so Search playlists and Sort are enabled. Add assertions that Compare and Move buttons are enabled, How it works is enabled, Reload playlists and Reload genres stay disabled. Add a plan-screen case where Update is disabled while the quota notice is showing. Keep leftover Continue disabled.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ui/app.test.tsx`
Expected: FAIL because Sort is still disabled.

- [ ] **Step 3: Write minimal implementation**

Stop using `quotaReached` to disable the picker, How it works, Scan, Compare, Move, and Resume. Keep it on Reload playlists, Reload genres, Confirm/Update, and Continue. `failureText` already shows `Error.message`, so `SavedCopyIncompleteError` surfaces through the existing catch paths.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/ui/app.test.tsx`
Expected: PASS

---

### Task 4: Full verification

**Files:**
- Test: whole suite

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors
