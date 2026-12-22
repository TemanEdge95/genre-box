import { describe, expect, it, vi } from "vitest";
import { savedLibrary, SavedCopyIncompleteError } from "../../src/app/saved-library";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

function storage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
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

  it("raises SavedCopyIncompleteError when a saved revision does not match", async () => {
    const saved = storage();
    saved.setItem("genre-box.playlists", JSON.stringify(playlists));
    saved.setItem("genre-box.playlist-items", JSON.stringify({ source: { revision: "old", items } }));
    const library = live();
    await expect(savedLibrary(library, saved).getItems("source")).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(library.getItems).not.toHaveBeenCalled();
  });

  it("does not write through to the live library", async () => {
    const library = live();
    const reads = savedLibrary(library, storage());
    await expect(reads.createPlaylist({ name: "N", description: "", isPublic: false })).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    await expect(reads.addTracks("source", ["t1"])).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    await expect(reads.removeTracks("source", ["t1"])).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(library.createPlaylist).not.toHaveBeenCalled();
    expect(library.addTracks).not.toHaveBeenCalled();
    expect(library.removeTracks).not.toHaveBeenCalled();
  });
});
