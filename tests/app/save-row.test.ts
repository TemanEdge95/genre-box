import { describe, expect, it } from "vitest";
import { createController } from "../../src/app/controller";
import type { LibraryItem, LibraryProvider, LibrarySetup } from "../../src/library/types";
import type { ArtistTagRecord, GroupTagRecord, TagMemory, TrackTagRecord } from "../../src/memory/types";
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

function memory() {
  const artists = new Map<string, ArtistTagRecord>();
  const groups = new Map<string, GroupTagRecord>();
  const tracks = new Map<string, TrackTagRecord>();
  const store: TagMemory = {
    getArtist: async (_provider, id) => artists.get(id) ?? null,
    getGroup: async (_provider, ids) => groups.get([...ids].sort().join()) ?? null,
    getTrack: async (_provider, id) => tracks.get(id) ?? null,
    getArtistSource: async () => null,
    saveArtist: async (record) => void artists.set(record.artistId, record),
    saveGroup: async (record) => void groups.set([...record.artistIds].sort().join(), record),
    saveTrack: async (record) => void tracks.set(record.trackId, record),
    saveArtistSource: async () => {},
    deleteTrack: async (_provider, id) => void tracks.delete(id),
    replaceAll: async () => {},
    exportAll: async () => ({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [] }),
  };
  return { store, artists, groups, tracks };
}

const song = (id: string, ...artistIds: string[]): LibraryItem => ({
  id,
  name: id,
  kind: "track",
  artists: artistIds.map((artistId) => ({ id: artistId, name: artistId.toUpperCase() })),
});

/** An album of three tracks by A, one track by A with B, one by C, and a track without any artist id. */
const source = [song("a1", "a"), song("a2", "a"), song("a3", "a"), song("ab", "a", "b"), song("c1", "c"), song("none")];

function setup() {
  const library = {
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
      return null;
    },
    async connect() {},
    async disconnect() {},
    async listPlaylists() {
      return [{ id: "source", name: "Source", description: "", trackCount: source.length, canAddTracks: true }];
    },
    async getItems() {
      return source;
    },
    async createPlaylist() {
      throw new Error("unused");
    },
    async addTracks() {},
    async removeTracks() {},
  } as unknown as LibraryProvider & LibrarySetup;
  const saved = memory();
  const controller = createController({
    library,
    genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
    memory: saved.store,
    tutorialStorage: storage(),
  });
  return { controller, ...saved };
}

const tagsByTrack = (plan: Awaited<ReturnType<ReturnType<typeof setup>["controller"]["scan"]>>) =>
  Object.fromEntries(plan.rows.map((row) => [row.item.id, row.tags]));

describe("saveRow scope", () => {
  it("tags every track of the plan by the same artists at once, and keeps that on the open plan", async () => {
    const { controller, groups, artists } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("a2", ["#post_punk"], "artist");
    expect(tagsByTrack(plan)).toEqual({
      a1: ["#post_punk"],
      a2: ["#post_punk"],
      a3: ["#post_punk"],
      ab: ["#post_punk"],
      c1: [],
      none: [],
    });
    expect(groups.size).toBe(0);
    expect(artists.size).toBe(0);
    // A track by A with B belongs to A, so the same choice reaches it and B stays unsaved.
    const collaboration = plan.rows.find((row) => row.key === "ab");
    expect(collaboration?.state).toBe("ready");
    expect(groups.has("a,b")).toBe(false);
    expect(artists.has("b")).toBe(false);
  });

  it("does not carry a one-track choice onto a later collaboration", async () => {
    const { controller } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("a2", ["#post_punk"], "track");
    const collaboration = plan.rows.find((row) => row.key === "ab");
    expect(collaboration?.state).toBe("ask");
    expect(collaboration?.preselected).toBeUndefined();
  });

  it("is the default scope", async () => {
    const { controller } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("a1", ["#rock"]);
    expect(tagsByTrack(plan).a3).toEqual(["#rock"]);
  });

  it("tags one track alone and keeps the artists unremembered", async () => {
    const { controller, groups, artists, tracks } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("a2", ["#post_punk"], "track");
    expect(tagsByTrack(plan).a1).toEqual([]);
    expect(tagsByTrack(plan).a2).toEqual(["#post_punk"]);
    expect(tagsByTrack(plan).a3).toEqual([]);
    expect(groups.size).toBe(0);
    expect(artists.size).toBe(0);
    expect(tracks.size).toBe(0);
  });

  it("asks again on the next scan after a one-track choice", async () => {
    const { controller } = setup();
    await controller.scan("source");
    await controller.saveRow("a2", ["#post_punk"], "track");
    const again = await controller.scan("source");
    expect(again.rows.find((row) => row.key === "a2")?.state).toBe("ask");
    expect(tagsByTrack(again).a2).toEqual([]);
    expect(tagsByTrack(again).a1).toEqual([]);
  });

  it("replaces a one-track choice on the open plan when the artists are tagged together later", async () => {
    const { controller, tracks } = setup();
    await controller.scan("source");
    await controller.saveRow("a2", ["#electro"], "track");
    const plan = await controller.saveRow("a1", ["#post_punk"], "artist");
    expect(tagsByTrack(plan).a2).toEqual(["#post_punk"]);
    expect(tracks.size).toBe(0);
    const again = await controller.scan("source");
    expect(again.rows.find((row) => row.key === "a2")?.state).toBe("ask");
  });

  it("does not save an excluded tag", async () => {
    const savedStorage = storage();
    savedStorage.setItem("genre-box.excluded-tags", JSON.stringify(["#archive"]));
    const saved = memory();
    const library = {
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
        return null;
      },
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [{ id: "source", name: "Source", description: "", trackCount: source.length, canAddTracks: true }];
      },
      async getItems() {
        return source;
      },
      async createPlaylist() {
        throw new Error("unused");
      },
      async addTracks() {},
      async removeTracks() {},
    } as unknown as LibraryProvider & LibrarySetup;
    const controller = createController({
      library,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: saved.store,
      tutorialStorage: savedStorage,
    });
    await controller.scan("source");
    const plan = await controller.saveRow("a1", ["#archive", "#post_punk"], "artist");
    expect(tagsByTrack(plan).a1).toEqual(["#post_punk"]);
    expect(saved.artists.size).toBe(0);
    expect(saved.groups.size).toBe(0);
  });

  it("leaves the row asking when every saved tag is excluded", async () => {
    const savedStorage = storage();
    savedStorage.setItem("genre-box.excluded-tags", JSON.stringify(["#archive"]));
    const saved = memory();
    const library = {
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
        return null;
      },
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [{ id: "source", name: "Source", description: "", trackCount: source.length, canAddTracks: true }];
      },
      async getItems() {
        return source;
      },
      async createPlaylist() {
        throw new Error("unused");
      },
      async addTracks() {},
      async removeTracks() {},
    } as unknown as LibraryProvider & LibrarySetup;
    const controller = createController({
      library,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: saved.store,
      tutorialStorage: savedStorage,
    });
    await controller.scan("source");
    const plan = await controller.saveRow("a1", ["#archive"], "artist");
    expect(plan.rows.find((row) => row.key === "a1")?.state).toBe("ask");
    expect(saved.artists.size).toBe(0);
    expect(saved.groups.size).toBe(0);
  });

  it("saves a track without artist ids by itself whatever the scope", async () => {
    const { controller, tracks, groups } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("none", ["#ambient"], "artist");
    expect(tagsByTrack(plan).none).toEqual(["#ambient"]);
    expect(tracks.size).toBe(0);
    expect(groups.size).toBe(0);
  });

  it("keeps a saved choice on the open plan and does not remember it for the next scan", async () => {
    const { controller, artists, groups, tracks } = setup();
    await controller.scan("source");
    const plan = await controller.saveRow("a2", ["#post_punk"], "artist");
    expect(tagsByTrack(plan).a1).toEqual(["#post_punk"]);
    expect(artists.size).toBe(0);
    expect(groups.size).toBe(0);
    expect(tracks.size).toBe(0);
    const restored = await controller.loadDraft();
    expect(tagsByTrack(restored!).a1).toEqual(["#post_punk"]);
    const again = await controller.scan("source");
    expect(again.rows.find((row) => row.key === "a1")?.state).toBe("ask");
    expect(tagsByTrack(again).a1).toEqual([]);
  });

  it("puts a skipped row back to ask", async () => {
    const library = {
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
        return null;
      },
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [{ id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true }];
      },
      async getItems() {
        return [{ id: "ep", name: "Night bus conversation", kind: "episode" as const, artists: [] }];
      },
      async createPlaylist() {
        throw new Error("unused");
      },
      async addTracks() {},
      async removeTracks() {},
    } as unknown as LibraryProvider & LibrarySetup;
    const controller = createController({
      library,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory().store,
      tutorialStorage: storage(),
    });
    const scanned = await controller.scan("source");
    expect(scanned.rows[0]?.state).toBe("skipped");
    const plan = await controller.askAgain("ep");
    expect(plan.rows[0]?.state).toBe("ask");
  });

  it("drops a created playlist and returns tracks that only had its genres to ask", async () => {
    const { controller } = setup();
    await controller.scan("source");
    const saved = await controller.saveRow("a1", ["#new_genre"], "track");
    expect(saved.creates.map((create) => create.tags)).toEqual([["#new_genre"]]);
    const key = saved.creates[0]!.key;
    const plan = await controller.removeCreate(key);
    expect(plan.creates).toEqual([]);
    expect(plan.rows.find((row) => row.key === "a1")?.state).toBe("ask");
    expect(plan.rows.find((row) => row.key === "a1")?.tags).toEqual([]);
  });
});
