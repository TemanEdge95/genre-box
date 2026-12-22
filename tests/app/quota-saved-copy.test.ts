import { describe, expect, it, vi } from "vitest";
import { createController } from "../../src/app/controller";
import { SavedCopyIncompleteError } from "../../src/app/saved-library";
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
  { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true, owned: true, revision: "s1" },
  { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, owned: true, revision: "p1" },
  { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, owned: true, revision: "r1" },
];

const items: Record<string, LibraryItem[]> = {
  source: [song("t1", "ada", "Ada")],
  post: [song("t1", "ada", "Ada")],
  rock: [song("t2", "ada", "Ada")],
};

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
  return store;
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
      return items[id] ?? [];
    },
    async createPlaylist() {
      throw new Error("unused");
    },
    async addTracks() {},
    async removeTracks() {},
    ...overrides,
  } as unknown as LibraryProvider & LibrarySetup;
}

function rememberQuota(saved: Storage) {
  saved.setItem("genre-box.quota-blocked-at", String(Date.now()));
  saved.setItem("genre-box.quota-retry-at", String(Date.now() + 24 * 60 * 60 * 1000));
}

function seedCopy(saved: Storage, withItems = true) {
  saved.setItem("genre-box.playlists", JSON.stringify(playlists));
  if (!withItems) return;
  saved.setItem("genre-box.playlist-items", JSON.stringify({
    source: { revision: "s1", items: items.source },
    post: { revision: "p1", items: items.post },
    rock: { revision: "r1", items: items.rock },
  }));
}

const adaTags: ArtistSourceRecord = {
  providerId: "library",
  artistId: "ada",
  artistName: "Ada",
  playlistTags: [],
  sourceTags: [{ tag: "#post_punk", weight: 1 }],
  updatedAt: "t",
};

describe("quota saved copy", () => {
  it("scans from the saved copy while the quota is remembered", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    seedCopy(saved);
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory([adaTags]),
      tutorialStorage: saved,
    });
    const plan = await controller.scan("source");
    expect(plan.rows).toHaveLength(1);
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
  });

  it("compares and moves from the saved copy while the quota is remembered", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    seedCopy(saved);
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory(),
      tutorialStorage: saved,
    });
    const compare = await controller.compare([], undefined);
    const move = await controller.move([], undefined);
    expect(compare.groups.map((group) => group.artistId)).toEqual(["ada"]);
    expect(move.groups.map((group) => group.artistId)).toEqual(["ada"]);
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
  });

  it("stops a saved scan when a playlist's tracks were never saved", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    seedCopy(saved, false);
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory([adaTags]),
      tutorialStorage: saved,
    });
    await expect(controller.scan("source")).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
    expect(controller.quotaRetryAt()).not.toBeNull();
  });

  it("still uses the saved copy when light loads are off", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    seedCopy(saved);
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory([adaTags]),
      tutorialStorage: saved,
    });
    controller.setLightLoads(false);
    await controller.scan("source");
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
  });

  it("stops compare when the playlist list was never saved", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory(),
      tutorialStorage: saved,
    });
    await expect(controller.compare([], undefined)).rejects.toBeInstanceOf(SavedCopyIncompleteError);
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
  });

  it("uses the live library again after a quota check succeeds", async () => {
    const listPlaylists = vi.fn(async () => playlists);
    const getItems = vi.fn(async (id: string) => items[id] ?? []);
    const saved = storage();
    seedCopy(saved);
    rememberQuota(saved);
    const controller = createController({
      library: library({ listPlaylists, getItems }),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory([adaTags]),
      tutorialStorage: saved,
    });
    await controller.checkQuota();
    expect(controller.quotaRetryAt()).toBeNull();
    controller.setLightLoads(false);
    await controller.scan("source");
    expect(getItems).toHaveBeenCalled();
  });
});
