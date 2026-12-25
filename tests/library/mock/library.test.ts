import { describe, expect, it, vi } from "vitest";
import { abortError } from "../../../src/app/abort";
import { createMockGenres } from "../../../src/library/mock/genres";
import { CATALOG_KEY, CATALOG_VERSION, readCatalog } from "../../../src/library/mock/catalog";
import { createMockLibrary } from "../../../src/library/mock/library";
import { GenreLookupError } from "../../../src/genres/types";

function memoryStorage(): Storage {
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

function library(storage = memoryStorage(), sleep = vi.fn(async () => {})) {
  return {
    storage,
    sleep,
    mock: createMockLibrary({
      storage,
      sleep,
      reload: () => {},
    }),
  };
}

describe("mock library", () => {
  it("starts signed out and signs in after connect", async () => {
    const reload = vi.fn();
    const storage = memoryStorage();
    const mock = createMockLibrary({ storage, sleep: async () => {}, reload });
    expect(await mock.getAccount()).toBeNull();
    await mock.connect();
    expect(reload).toHaveBeenCalledOnce();
    expect(await mock.getAccount()).toEqual({
      providerId: "mock",
      providerLabel: mock.label,
      userLabel: "Mock Listener",
    });
  });

  it("lists liked songs, tagged playlists, and enough rows to page", async () => {
    const { mock, storage } = library();
    storage.setItem("genre-box.mock.signed-in", "1");
    const playlists = await mock.listPlaylists();
    expect(playlists[0]).toMatchObject({ id: "saved-tracks", canAddTracks: false });
    expect(playlists.some((playlist) => playlist.description.includes("#post_punk"))).toBe(true);
    expect(playlists.some((playlist) => playlist.id === "friend-mix")).toBe(false);
    expect(playlists.every((playlist) => playlist.id === "saved-tracks" || playlist.owned === true)).toBe(true);
    expect(playlists.length).toBeGreaterThan(24);
  });

  it("reads tracks, including a collaboration, a skipped item, and a compare duplicate", async () => {
    const { mock, storage } = library();
    storage.setItem("genre-box.mock.signed-in", "1");
    const source = await mock.getItems("late-night");
    expect(source.length).toBeGreaterThan(12);
    expect(source.some((item) => item.artists.length > 1)).toBe(true);
    expect(source.some((item) => item.kind !== "track")).toBe(true);
    const postPunk = await mock.getItems("post-punk");
    const darkwave = await mock.getItems("darkwave");
    expect(postPunk.length).toBeGreaterThan(4);
    expect(darkwave.length).toBeGreaterThan(4);
    const shared = postPunk.filter((item) => darkwave.some((other) => other.artists.some((artist) => item.artists.some((entry) => entry.id === artist.id))));
    expect(shared.length).toBeGreaterThan(0);
  });

  it("replaces an older saved catalog and keeps a current one", async () => {
    const { mock, storage } = library();
    storage.setItem("genre-box.mock.signed-in", "1");
    storage.setItem(CATALOG_KEY, JSON.stringify({
      nextPlaylist: 9,
      playlists: [{ id: "old", name: "Old Mix", description: "", trackCount: 0, canAddTracks: true }],
      items: { old: [] },
    }));
    const playlists = await mock.listPlaylists();
    expect(playlists.some((playlist) => playlist.id === "old")).toBe(false);
    expect(playlists.some((playlist) => playlist.id === "late-night")).toBe(true);
    expect(playlists.some((playlist) => /^Archive \d+$/.test(playlist.name))).toBe(false);
    expect(readCatalog(storage).version).toBe(CATALOG_VERSION);

    const saved = readCatalog(storage);
    saved.playlists.push({ id: "kept", name: "Kept", description: "", trackCount: 0, canAddTracks: true, revision: "1" });
    storage.setItem(CATALOG_KEY, JSON.stringify(saved));
    expect((await mock.listPlaylists()).some((playlist) => playlist.id === "kept")).toBe(true);
  });

  it("removes a track from Liked Songs", async () => {
    const { mock, storage } = library();
    storage.setItem("genre-box.mock.signed-in", "1");
    expect((await mock.getItems("saved-tracks")).some((item) => item.id === "joy-1")).toBe(true);
    await mock.removeTracks("saved-tracks", ["joy-1"]);
    expect((await mock.getItems("saved-tracks")).some((item) => item.id === "joy-1")).toBe(false);
  });

  it("creates a playlist and keeps added tracks after a reload of the catalog", async () => {
    const storage = memoryStorage();
    const first = createMockLibrary({ storage, sleep: async () => {}, reload: () => {} });
    storage.setItem("genre-box.mock.signed-in", "1");
    const created = await first.createPlaylist({ name: "Cold Wave", description: "Tracks for these genres: #cold_wave", isPublic: false });
    await first.addTracks(created.id, ["molchat-1"]);
    const second = createMockLibrary({ storage, sleep: async () => {}, reload: () => {} });
    expect((await second.listPlaylists()).some((playlist) => playlist.id === created.id)).toBe(true);
    expect((await second.getItems(created.id)).map((item) => item.id)).toEqual(["molchat-1"]);
  });

  it("waits on reads and writes, and reports one library pause", async () => {
    const sleep = vi.fn(async () => {});
    const onRateLimit = vi.fn();
    const storage = memoryStorage();
    storage.setItem("genre-box.mock.signed-in", "1");
    const mock = createMockLibrary({ storage, sleep, reload: () => {}, onRateLimit });
    await mock.checkQuota();
    await mock.listPlaylists();
    await mock.getItems("late-night");
    expect(sleep.mock.calls.length).toBeGreaterThan(2);
    expect(onRateLimit).toHaveBeenCalled();
    expect(sleep.mock.calls.some(([ms]) => ms >= 1000)).toBe(true);
  });

  it("stops a wait when the caller aborts", async () => {
    const storage = memoryStorage();
    storage.setItem("genre-box.mock.signed-in", "1");
    const mock = createMockLibrary({
      storage,
      sleep: async () => {
        throw abortError();
      },
      reload: () => {},
    });
    await expect(mock.listPlaylists()).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("mock genres", () => {
  it("returns weighted tags after a wait, and fails one artist", async () => {
    const sleep = vi.fn(async () => {});
    const genres = createMockGenres({ sleep });
    expect(genres.isConfigured()).toBe(true);
    const tags = await genres.getArtistTags("Joy Division");
    expect(tags[0]?.tag).toBe("#post_punk");
    expect(sleep).toHaveBeenCalled();
    await expect(genres.getArtistTags("Lost Signal")).rejects.toBeInstanceOf(GenreLookupError);
  });
});
