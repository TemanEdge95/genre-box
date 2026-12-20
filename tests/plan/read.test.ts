import { describe, expect, it, vi } from "vitest";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import { presenceMarks } from "../../src/plan/presence";
import { readTrackIds } from "../../src/plan/read";

const playlist = (id: string, revision?: string): PlaylistSummary => ({
  id,
  name: id,
  description: "",
  trackCount: 1,
  canAddTracks: true,
  ...(revision ? { revision } : {}),
});

const track = (id: string): LibraryItem => ({ id, name: id, artists: [], kind: "track" });

function provider() {
  const getItems = vi.fn(async (id: string) => [track(`${id}-new`)]);
  return { provider: { getItems } as unknown as LibraryProvider, getItems };
}

describe("readTrackIds", () => {
  it("reads every playlist when nothing is known", async () => {
    const { provider: library, getItems } = provider();
    const ids = await readTrackIds({ provider: library, playlists: [playlist("a", "1"), playlist("b", "1")], onProgress: () => {} });
    expect(getItems).toHaveBeenCalledTimes(2);
    expect(ids.get("a")?.has("a-new")).toBe(true);
  });

  it("skips a playlist whose revision has not changed and reads one that has", async () => {
    const { provider: library, getItems } = provider();
    const progress: Array<[number, number]> = [];
    const ids = await readTrackIds({
      provider: library,
      playlists: [playlist("a", "2"), playlist("b", "2")],
      known: {
        playlists: [playlist("a", "2"), playlist("b", "1")],
        trackIdsByPlaylist: new Map([
          ["a", presenceMarks([track("a-old")])],
          ["b", presenceMarks([track("b-old")])],
        ]),
      },
      onProgress: (index, total) => progress.push([index, total]),
    });
    expect(getItems).toHaveBeenCalledTimes(1);
    expect(getItems).toHaveBeenCalledWith("b");
    expect(ids.get("a")?.has("a-old")).toBe(true);
    expect(ids.get("b")?.has("b-new")).toBe(true);
    expect(ids.get("b")?.has("b-old")).toBe(false);
    expect(progress).toEqual([[2, 2]]);
  });

  it("reads again a playlist that was saved before fingerprints were kept", async () => {
    const { provider: library, getItems } = provider();
    await readTrackIds({
      provider: library,
      playlists: [playlist("a", "1")],
      known: { playlists: [playlist("a", "1")], trackIdsByPlaylist: new Map([["a", new Set(["a-old"])]]) },
      onProgress: () => {},
    });
    expect(getItems).toHaveBeenCalledTimes(1);
  });

  it("reads again when the library gives no revision", async () => {
    const { provider: library, getItems } = provider();
    await readTrackIds({
      provider: library,
      playlists: [playlist("a")],
      known: { playlists: [playlist("a")], trackIdsByPlaylist: new Map([["a", new Set(["a-old"])]]) },
      onProgress: () => {},
    });
    expect(getItems).toHaveBeenCalledTimes(1);
  });
});
