import { describe, expect, it, vi } from "vitest";
import { createController } from "../../src/app/controller";
import type { LibraryItem, LibraryProvider, LibrarySetup, PlaylistSummary } from "../../src/library/types";
import type { ArtistSourceRecord, TagMemory } from "../../src/memory/types";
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

const song = (id: string, artistId: string, name: string): LibraryItem => ({
  id,
  name: id,
  kind: "track",
  artists: [{ id: artistId, name }],
  album: "Album",
  durationMs: 180_000,
});

const playlists: PlaylistSummary[] = [
  { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true, revision: "s1" },
  { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "p1" },
];

function memory(saved: ArtistSourceRecord[] = []) {
  const sources = new Map(saved.map((record) => [record.artistId, record]));
  const store: TagMemory = {
    getArtist: async () => null,
    getGroup: async () => null,
    getTrack: async () => null,
    getArtistSource: async (_provider, id) => sources.get(id) ?? null,
    saveArtist: async () => {},
    saveGroup: async () => {},
    saveTrack: async () => {},
    saveArtistSource: async (record) => void sources.set(record.artistId, record),
    deleteTrack: async () => {},
    replaceAll: async (file) => {
      sources.clear();
      for (const record of file.artistSources) sources.set(record.artistId, record);
    },
    exportAll: async () => ({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [...sources.values()] }),
  };
  return { store, sources };
}

function library(overrides: Partial<LibraryProvider> = {}) {
  return {
    id: "library",
    label: "Library",
    tagging: testTagging,
    brand: testBrand,
    fields: [],
    details: [],
    getValue: () => "",
    setValue: () => {},
    isConfigured: () => true,
    async getAccount() {
      return { providerId: "library", providerLabel: "Library", userLabel: "Ada" };
    },
    async checkQuota() {},
    async connect() {},
    async disconnect() {},
    async listPlaylists() {
      return playlists;
    },
    async getItems(id: string) {
      return id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")];
    },
    async createPlaylist() {
      throw new Error("unused");
    },
    async addTracks() {},
    async removeTracks() {},
    ...overrides,
  } as unknown as LibraryProvider & LibrarySetup;
}

describe("light loads", () => {
  it("is on until the saved choice turns it off", () => {
    const saved = storage();
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: saved,
    });
    expect(controller.lightLoads()).toBe(true);
    controller.setLightLoads(false);
    expect(controller.lightLoads()).toBe(false);
    expect(saved.getItem("genre-box.light-loads")).toBe("0");
  });

  it("reuses the loaded playlist list and stored tracks while light loads are on", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")]));
    const saved = storage();
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: saved,
    });
    await controller.listPlaylists(undefined, true);
    expect(listPlaylists).toHaveBeenCalledTimes(1);
    await controller.scan("source");
    expect(listPlaylists).toHaveBeenCalledTimes(1);
    expect(getItems.mock.calls.map((call) => call[0])).toEqual(["source", "post"]);
    getItems.mockClear();
    listPlaylists.mockClear();
    await controller.scan("source");
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
  });

  it("reads a playlist again when its revision changes", async () => {
    let revision = "p1";
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")]));
    const listPlaylists = vi.fn(async () => [
      playlists[0]!,
      { ...playlists[1]!, revision },
    ]);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: storage(),
    });
    await controller.listPlaylists(undefined, true);
    await controller.scan("source");
    revision = "p2";
    await controller.listPlaylists(undefined, true);
    getItems.mockClear();
    await controller.scan("source");
    expect(getItems.mock.calls.map((call) => call[0])).toEqual(["post"]);
  });

  it("asks the library again on sort when light loads are off", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")]));
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: storage(),
    });
    controller.setLightLoads(false);
    await controller.listPlaylists(undefined, true);
    await controller.scan("source");
    expect(listPlaylists).toHaveBeenCalledTimes(2);
    expect(getItems).toHaveBeenCalled();
  });

  it("confirms a sort from the tracks already read when light loads are on", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : []));
    const addTracks = vi.fn(async () => {});
    const controller = createController({
      library: library({ getItems, addTracks }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: storage(),
    });
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_punk"], "artist");
    getItems.mockClear();
    await controller.confirm();
    expect(getItems).not.toHaveBeenCalled();
    expect(addTracks).toHaveBeenCalledWith("post", ["t1"]);
  });

  it("reads destinations again on confirm when light loads are off", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : []));
    const addTracks = vi.fn(async () => {});
    const controller = createController({
      library: library({ getItems, addTracks }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: storage(),
    });
    controller.setLightLoads(false);
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_punk"], "artist");
    getItems.mockClear();
    await controller.confirm();
    expect(getItems).toHaveBeenCalledWith("post");
    expect(addTracks).toHaveBeenCalledWith("post", ["t1"]);
  });

  it("reuses stored tracks on compare after the page is opened again", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")]));
    const saved = storage();
    const first = createController({
      library: library({ getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: saved,
    });
    await first.listPlaylists(undefined, true);
    await first.compare([]);
    expect(getItems).toHaveBeenCalled();
    getItems.mockClear();
    const second = createController({
      library: library({ getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: saved,
    });
    await second.compare([]);
    expect(getItems).not.toHaveBeenCalled();
  });

  it("skips the extra quota check when light loads are on and playlists are already saved", async () => {
    const checkQuota = vi.fn(async () => {});
    const saved = storage();
    const controller = createController({
      library: library({ checkQuota }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: saved,
    });
    expect(controller.needsQuotaCheck()).toBe(true);
    await controller.listPlaylists(undefined, true);
    expect(controller.needsQuotaCheck()).toBe(false);
    controller.setLightLoads(false);
    expect(controller.needsQuotaCheck()).toBe(true);
  });

  it("reuses stored tracks and saved genres when reloading genres with light loads on", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [song("t1", "ada", "Ada")] : [song("t2", "ada", "Ada")]));
    const getArtistTags = vi.fn(async () => [{ tag: "#post_punk", weight: 1 }]);
    const savedMemory = memory([
      {
        providerId: "library",
        artistId: "ada",
        artistName: "Ada",
        playlistTags: ["#post_punk"],
        sourceTags: [{ tag: "#post_punk", weight: 1 }],
        updatedAt: "t",
      },
    ]);
    const controller = createController({
      library: library({ getItems }),
      genres: { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memory: savedMemory.store,
      tutorialStorage: storage(),
    });
    await controller.scan("source");
    getItems.mockClear();
    getArtistTags.mockClear();
    await controller.reloadGenres(playlists);
    expect(getItems).not.toHaveBeenCalled();
    expect(getArtistTags).not.toHaveBeenCalled();
  });

  it("clears saved playlists, tracks, genres, and unfinished work", async () => {
    const saved = storage();
    saved.setItem("genre-box.light-loads", "1");
    saved.setItem("genre-box.locale", "en");
    const stored = memory([
      {
        providerId: "library",
        artistId: "ada",
        artistName: "Ada",
        playlistTags: [],
        sourceTags: [{ tag: "#post_punk", weight: 1 }],
        updatedAt: "t",
      },
    ]);
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: stored.store,
      tutorialStorage: saved,
    });
    await controller.listPlaylists(undefined, true);
    await controller.scan("source");
    await controller.clearSavedData();
    expect(saved.getItem("genre-box.playlists")).toBeNull();
    expect(saved.getItem("genre-box.playlist-items")).toBeNull();
    expect(saved.getItem("genre-box.draft")).toBeNull();
    expect(saved.getItem("genre-box.light-loads")).toBe("1");
    expect(saved.getItem("genre-box.locale")).toBe("en");
    expect(stored.sources.size).toBe(0);
    expect(await controller.loadDraft()).toBeNull();
  });
});
