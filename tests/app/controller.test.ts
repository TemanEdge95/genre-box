import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { createController } from "../../src/app/controller";
import { LibraryQuotaError, type LibraryProvider, type LibrarySetup } from "../../src/library/types";
import { openMemory } from "../../src/memory/db";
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

function library(disconnect = vi.fn(async () => {})) {
  return {
    id: "library",
    label: "Library",
    tagging: testTagging,
    brand: testBrand,
    label_: "",
    fields: [],
    details: [],
    getValue: () => "",
    setValue: () => {},
    isConfigured: () => true,
    async getAccount() {
      return null;
    },
    async connect() {},
    disconnect,
    async listPlaylists() {
      return [];
    },
    async getItems() {
      return [];
    },
    async createPlaylist() {
      throw new Error("unused");
    },
    async addTracks() {},
    async removeTracks() {},
  } as unknown as LibraryProvider & LibrarySetup;
}

describe("createController disconnect", () => {
  it("deletes what the library supplied but keeps tag memory", async () => {
    const saved = storage();
    saved.setItem("genre-box.playlists", "[]");
    saved.setItem("genre-box.draft", "{}");
    saved.setItem("genre-box.quota-blocked-at", "1");
    saved.setItem("genre-box.quota-retry-at", "2");
    saved.setItem("genre-box.quota-retry-exact", "1");
    saved.setItem("genre-box.compare-draft", "{}");
    saved.setItem("genre-box.move-draft", "{}");
    saved.setItem("genre-box.how-it-works-seen", "1");
    const forget = vi.fn();
    const disconnect = vi.fn(async () => {});
    const controller = createController({
      library: library(disconnect),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {} as never,
      tutorialStorage: saved,
      activity: {
        report: () => {},
        start: () => {},
        stop: () => {},
        signal: new AbortController().signal,
        stopped: false,
        remember: () => {},
        savedAccount: () => null,
        forget,
      },
    });
    await controller.disconnect();
    expect(disconnect).toHaveBeenCalled();
    expect(saved.getItem("genre-box.playlists")).toBeNull();
    expect(saved.getItem("genre-box.draft")).toBeNull();
    expect(saved.getItem("genre-box.compare-draft")).toBeNull();
    expect(saved.getItem("genre-box.move-draft")).toBeNull();
    expect(saved.getItem("genre-box.quota-blocked-at")).toBeNull();
    expect(saved.getItem("genre-box.quota-retry-at")).toBeNull();
    expect(saved.getItem("genre-box.quota-retry-exact")).toBeNull();
    expect(saved.getItem("genre-box.how-it-works-seen")).toBe("1");
    expect(forget).toHaveBeenCalled();
    expect(await controller.loadDraft()).toBeNull();
  });
});

describe("createController compare", () => {
  it("reads tagged editable playlists except excluded tags, and skips a playlist that has not changed", async () => {
    const saved = storage();
    const getItems = vi.fn(async () => [
      { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
    ]);
    const rows = [
      { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "mix", name: "Friday Mix", description: "", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "archive", name: "Archive", description: "#archive", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "liked", name: "Liked", description: "", trackCount: 1, canAddTracks: false, revision: "r1" },
    ];
    const controller = createController({
      library: { ...library(), listPlaylists: async () => rows, getItems } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {} as never,
      tutorialStorage: saved,
    });
    const review = await controller.compare(["#archive"]);
    expect(getItems).toHaveBeenCalledTimes(3);
    expect(review.groups.map((group) => group.artistId)).toEqual(["ada"]);
    getItems.mockClear();
    await controller.compare(["#archive"]);
    expect(getItems).not.toHaveBeenCalled();
  });
});

describe("createController move", () => {
  it("lists every main artist, including one who is already in only one playlist", async () => {
    const rows = [
      { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "mix", name: "Friday Mix", description: "", trackCount: 1, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => rows,
        getItems: async (id: string) => {
          if (id === "post") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
          if (id === "rock") return [{ id: "t2", name: "Solo", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] }];
          return [];
        },
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: { getArtistSource: async () => null } as never,
      tutorialStorage: storage(),
    });
    const review = await controller.move([]);
    expect(review.groups.map((group) => group.artistId)).toEqual(["ada", "bea"]);
    expect(review.choices).toEqual({});
    expect(review.destinations.map((entry) => entry.playlistId)).toEqual(["post", "rock"]);
    expect(review.groups[0]?.sides[0]?.tags).toEqual(["#post_punk"]);
  });

  it("puts the saved artist genres on each Move card", async () => {
    const rows = [
      { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => rows,
        getItems: async (id: string) => {
          if (id === "post") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
          if (id === "rock") return [{ id: "t2", name: "Solo", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] }];
          return [];
        },
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async (_providerId: string, artistId: string) => {
          if (artistId === "ada") {
            return {
              providerId: "library",
              artistId: "ada",
              artistName: "Ada",
              playlistTags: ["#punk_rock"],
              sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
              updatedAt: "t",
            };
          }
          return null;
        },
      } as never,
      tutorialStorage: storage(),
    });
    const review = await controller.move([]);
    expect(review.groups.find((group) => group.artistId === "ada")?.sourceTags).toEqual(["#gothic_rock"]);
    expect(review.groups.find((group) => group.artistId === "bea")?.sourceTags).toEqual([]);
    expect(review.groups.find((group) => group.artistId === "ada")?.playlistTags).toBeUndefined();
  });

  it("lists only artists from the chosen source playlist, and still shows their other tagged playlists", async () => {
    const rows = [
      { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "mix", name: "Friday Mix", description: "", trackCount: 2, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => rows,
        getItems: async (id: string) => {
          if (id === "mix") {
            return [
              { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
              { id: "t3", name: "Alone", kind: "track" as const, artists: [{ id: "cara", name: "Cara" }] },
            ];
          }
          if (id === "post") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
          if (id === "rock") return [{ id: "t2", name: "Solo", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] }];
          return [];
        },
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: { getArtistSource: async () => null } as never,
      tutorialStorage: storage(),
    });
    const review = await controller.move([], undefined, "mix");
    expect(review.groups.map((group) => group.artistId)).toEqual(["ada", "cara"]);
    expect(review.groups.find((group) => group.artistId === "ada")?.sides.map((side) => side.playlistId)).toEqual(["mix", "post"]);
    expect(review.groups.find((group) => group.artistId === "cara")?.sides.map((side) => side.playlistId)).toEqual(["mix"]);
    expect(review.destinations.map((entry) => entry.playlistId)).toEqual(["post", "rock"]);
  });

  it("takes a moved artist out of an untagged source playlist", async () => {
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => [
          { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 0, canAddTracks: true, revision: "r1" },
          { id: "mix", name: "Friday Mix", description: "", trackCount: 1, canAddTracks: true, revision: "r1" },
        ],
        getItems: async (id: string) => {
          if (id === "mix") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
          return [];
        },
        addTracks,
        removeTracks,
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async () => null,
        saveArtistSource: async () => {},
      } as never,
      tutorialStorage: storage(),
    });
    await controller.move([], undefined, "mix");
    controller.chooseMoveArtist("ada", "post");
    const outcome = await controller.confirmMove();
    expect(outcome.failed).toEqual([]);
    expect(addTracks).toHaveBeenCalledWith("post", ["t1"]);
    expect(removeTracks).toHaveBeenCalledWith("mix", ["t1"]);
  });

  it("moves an artist into a tagged playlist they are not in yet and remembers that playlist's genres", async () => {
    const saved = storage();
    const sources = new Map([["bea", {
      providerId: "library",
      artistId: "bea",
      artistName: "Bea",
      playlistTags: ["#rock"],
      sourceTags: [],
      updatedAt: "t",
    }]]);
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => [
          { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
          { id: "rock", name: "Rock", description: "#rock", trackCount: 1, canAddTracks: true, revision: "r1" },
        ],
        getItems: async (id: string) => {
          if (id === "rock") return [{ id: "t2", name: "Solo", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] }];
          return [];
        },
        addTracks,
        removeTracks,
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
        saveArtistSource: async (record: { artistId: string }) => void sources.set(record.artistId, record as never),
      } as never,
      tutorialStorage: saved,
    });
    await controller.move([]);
    controller.chooseMoveArtist("bea", "post");
    const outcome = await controller.confirmMove();
    expect(outcome.failed).toEqual([]);
    expect(addTracks).toHaveBeenCalledWith("post", ["t2"]);
    expect(removeTracks).toHaveBeenCalledWith("rock", ["t2"]);
    expect(sources.get("bea")?.playlistTags).toEqual(["#post_punk"]);
    expect(saved.getItem("genre-box.move-draft")).toBeTruthy();
  });

  it("saves the finished move writes when confirm hits the quota", async () => {
    const saved = storage();
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => [
          { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
          { id: "rock", name: "Rock", description: "#rock", trackCount: 2, canAddTracks: true, revision: "r1" },
        ],
        getItems: async (id: string) => {
          if (id === "post") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
          if (id === "rock") {
            return [
              { id: "t2", name: "Solo", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] },
              { id: "t3", name: "Other", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] },
            ];
          }
          return [];
        },
        addTracks: async (playlistId: string, trackIds: string[]) => {
          if (trackIds.includes("t2") || trackIds.includes("t3")) throw new LibraryQuotaError();
        },
        removeTracks: async () => {},
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async () => null,
        saveArtistSource: async () => {},
      } as never,
      tutorialStorage: saved,
    });
    await controller.move([]);
    controller.chooseMoveArtist("ada", "rock");
    controller.chooseMoveArtist("bea", "post");
    const outcome = await controller.confirmMove();
    expect(outcome.added.some((move) => move.trackIds.includes("t1"))).toBe(true);
    expect(outcome.stopped?.reason).toBe("quota");
    expect(controller.lastMoveResult()?.stopped?.reason).toBe("quota");
    const again = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: { getArtistSource: async () => null, saveArtistSource: async () => {} } as never,
      tutorialStorage: saved,
    });
    expect(again.lastMoveResult()?.added.some((move) => move.trackIds.includes("t1"))).toBe(true);
    expect(again.lastMoveResult()?.stopped?.reason).toBe("quota");
  });
});

describe("createController quota", () => {
  const day = 24 * 60 * 60 * 1000;

  function controllerFor(checkQuota: () => Promise<void>, saved: Storage) {
    return createController({
      library: { ...library(), checkQuota } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {} as never,
      tutorialStorage: saved,
    });
  }

  it("remembers a day after the first refusal, and forgets it when a later check works", async () => {
    const saved = storage();
    let fail = true;
    const controller = controllerFor(async () => {
      if (fail) throw new LibraryQuotaError();
    }, saved);
    const before = Date.now();
    await expect(controller.checkQuota()).rejects.toMatchObject({ name: "LibraryQuotaError" });
    const first = controller.quotaRetryAt();
    expect(first?.exact).toBe(false);
    expect(first?.at).toBeGreaterThanOrEqual(before + day);
    expect(first?.at).toBeLessThanOrEqual(Date.now() + day);
    const kept = saved.getItem("genre-box.quota-retry-at");
    await expect(controller.checkQuota()).rejects.toMatchObject({ name: "LibraryQuotaError" });
    expect(saved.getItem("genre-box.quota-retry-at")).toBe(kept);
    fail = false;
    await controller.checkQuota();
    expect(controller.quotaRetryAt()).toBeNull();
    expect(controller.quotaBlockedAt()).toBeNull();
  });

  it("keeps the return time the library names", async () => {
    const saved = storage();
    const retryAt = Date.now() + 3_600_000;
    const controller = controllerFor(async () => {
      throw new LibraryQuotaError(retryAt);
    }, saved);
    await expect(controller.checkQuota()).rejects.toBeInstanceOf(LibraryQuotaError);
    expect(controller.quotaRetryAt()).toEqual({ at: retryAt, exact: true });
  });

  it("keeps the saved query date when a later refusal names a later return", async () => {
    const saved = storage();
    const queriedAt = Date.now() - 60 * 60 * 1000;
    saved.setItem("genre-box.quota-blocked-at", String(queriedAt));
    saved.setItem("genre-box.quota-retry-at", String(queriedAt + day));
    const controller = controllerFor(async () => {
      throw new LibraryQuotaError(Date.now() + day);
    }, saved);
    await expect(controller.checkQuota()).rejects.toBeInstanceOf(LibraryQuotaError);
    expect(saved.getItem("genre-box.quota-blocked-at")).toBe(String(queriedAt));
    expect(controller.quotaRetryAt()?.at).toBe(queriedAt + day);
  });

  it("brings a slid return time back to a day after the saved query", () => {
    const saved = storage();
    const queriedAt = Date.now() - 60 * 60 * 1000;
    saved.setItem("genre-box.quota-blocked-at", String(queriedAt));
    saved.setItem("genre-box.quota-retry-at", String(Date.now() + day));
    saved.setItem("genre-box.quota-retry-exact", "1");
    const controller = controllerFor(async () => {}, saved);
    expect(controller.quotaRetryAt()).toEqual({ at: queriedAt + day, exact: false });
    expect(saved.getItem("genre-box.quota-retry-exact")).toBeNull();
  });
});

describe("createController confirm", () => {
  it("refreshes playlist tags after Update and clears saved choices", async () => {
    const sources = new Map<string, { providerId: string; artistId: string; artistName: string; playlistTags: string[]; sourceTags: { tag: string; weight: number }[]; updatedAt: string }>();
    sources.set("ada", {
      providerId: "library",
      artistId: "ada",
      artistName: "Ada",
      playlistTags: [],
      sourceTags: [{ tag: "#post_punk", weight: 3 }],
      updatedAt: "t",
    });
    const artists = [{ providerId: "library", artistId: "ada", artistName: "Ada", tags: ["#post_punk"], updatedAt: "t" }];
    const memory = {
      getArtist: async () => artists[0] ?? null,
      getGroup: async () => null,
      getTrack: async () => null,
      getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
      saveArtist: async () => {},
      saveGroup: async () => {},
      saveTrack: async () => {},
      saveArtistSource: async (record: { artistId: string; providerId: string; artistName: string; playlistTags: string[]; sourceTags: { tag: string; weight: number }[]; updatedAt: string }) => {
        sources.set(record.artistId, record);
      },
      deleteTrack: async () => {},
      replaceAll: async (file: { artistTags: typeof artists; artistSources: Array<{ artistId: string; providerId: string; artistName: string; playlistTags: string[]; sourceTags: { tag: string; weight: number }[]; updatedAt: string }> }) => {
        artists.splice(0, artists.length, ...file.artistTags);
        sources.clear();
        for (const record of file.artistSources) sources.set(record.artistId, record);
      },
      exportAll: async () => ({
        version: 1 as const,
        artistTags: [...artists],
        groupTags: [],
        trackTags: [],
        artistSources: [...sources.values()],
      }),
    };
    const playlists = [
      { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true },
      { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 0, canAddTracks: true },
    ];
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => id === "source"
          ? [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }]
          : [],
        addTracks: async () => {},
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory as never,
      tutorialStorage: storage(),
    });
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_punk"], "artist");
    const outcome = await controller.confirm();
    expect(outcome.failed).toEqual([]);
    expect(sources.get("ada")?.playlistTags).toEqual(["#post_punk"]);
    expect(artists).toEqual([]);
  });

  it("saves the finished sort writes when confirm hits the quota", async () => {
    const saved = storage();
    let creates = 0;
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => [
          { id: "source", name: "Source", description: "", trackCount: 2, canAddTracks: true },
        ],
        getItems: async (id: string) => id === "source"
          ? [
            { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
            { id: "t2", name: "Tune", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] },
          ]
          : [],
        createPlaylist: async (input: { name: string; description: string }) => {
          creates += 1;
          if (creates > 1) throw new LibraryQuotaError();
          return { id: "created-post", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
        },
        addTracks: async () => {},
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtist: async () => null,
        getGroup: async () => null,
        getTrack: async () => null,
        getArtistSource: async () => null,
        saveArtist: async () => {},
        saveGroup: async () => {},
        saveTrack: async () => {},
        saveArtistSource: async () => {},
        deleteTrack: async () => {},
        replaceAll: async () => {},
        exportAll: async () => ({ version: 1 as const, artistTags: [], groupTags: [], trackTags: [], artistSources: [] }),
      } as never,
      tutorialStorage: saved,
    });
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_punk"], "artist");
    await controller.saveRow("t2", ["#hip_hop"], "artist");
    const outcome = await controller.confirm();
    expect(outcome.created).toHaveLength(1);
    expect(outcome.stopped?.reason).toBe("quota");
    expect(controller.lastResult()?.created).toHaveLength(1);
    expect(controller.quotaRetryAt()).not.toBeNull();
    const again = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtist: async () => null,
        getGroup: async () => null,
        getTrack: async () => null,
        getArtistSource: async () => null,
        saveArtist: async () => {},
        saveGroup: async () => {},
        saveTrack: async () => {},
        saveArtistSource: async () => {},
        deleteTrack: async () => {},
        replaceAll: async () => {},
        exportAll: async () => ({ version: 1 as const, artistTags: [], groupTags: [], trackTags: [], artistSources: [] }),
      } as never,
      tutorialStorage: saved,
    });
    expect(again.lastResult()?.created).toHaveLength(1);
    expect(again.lastResult()?.stopped?.reason).toBe("quota");
  });
});

describe("createController confirmCompare", () => {
  function sourceMemory(records: Array<{
    artistId: string;
    artistName: string;
    playlistTags: string[];
    sourceTags?: { tag: string; weight: number }[];
  }>) {
    const sources = new Map(records.map((record) => [record.artistId, {
      providerId: "library",
      artistId: record.artistId,
      artistName: record.artistName,
      playlistTags: [...record.playlistTags],
      sourceTags: record.sourceTags ?? [],
      updatedAt: "t",
    }]));
    return {
      sources,
      memory: {
        getArtist: async () => null,
        getGroup: async () => null,
        getTrack: async () => null,
        getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
        saveArtist: async () => {},
        saveGroup: async () => {},
        saveTrack: async () => {},
        saveArtistSource: async (record: {
          artistId: string;
          providerId: string;
          artistName: string;
          playlistTags: string[];
          sourceTags: { tag: string; weight: number }[];
          updatedAt: string;
        }) => {
          sources.set(record.artistId, record);
        },
        deleteTrack: async () => {},
        replaceAll: async () => {},
        exportAll: async () => ({
          version: 1 as const,
          artistTags: [],
          groupTags: [],
          trackTags: [],
          artistSources: [...sources.values()],
        }),
      },
    };
  }

  const playlists = [
    { id: "post", name: "Post Punk", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
    { id: "rock", name: "Rock", description: "#rock", trackCount: 2, canAddTracks: true, revision: "r1" },
    { id: "drive", name: "Night Drive", description: "#darkwave #post_punk", trackCount: 1, canAddTracks: true, revision: "r1" },
  ];

  function itemsFor(id: string) {
    if (id === "post") return [{ id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] }];
    if (id === "rock") {
      return [
        { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
        { id: "t2", name: "Live", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
        { id: "b1", name: "Other", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] },
      ];
    }
    if (id === "drive") {
      return [
        { id: "t3", name: "Night", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] },
        { id: "b1", name: "Other", kind: "track" as const, artists: [{ id: "bea", name: "Bea" }] },
      ];
    }
    return [];
  }

  it("sets a moved artist's playlist tags to the kept playlist and leaves excluded tags", async () => {
    const saved = storage();
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#archive"]));
    const { sources, memory } = sourceMemory([
      { artistId: "ada", artistName: "Ada", playlistTags: ["#post_punk", "#rock", "#archive"], sourceTags: [{ tag: "#post_punk", weight: 2 }] },
      { artistId: "bea", artistName: "Bea", playlistTags: ["#rock", "#darkwave"], sourceTags: [] },
    ]);
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
        addTracks,
        removeTracks,
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory as never,
      tutorialStorage: saved,
    });
    await controller.compare(["#archive"]);
    controller.chooseArtist("ada", "drive");
    controller.chooseArtist("bea", "skip");
    const outcome = await controller.confirmCompare();
    expect(outcome.failed).toEqual([]);
    expect(sources.get("ada")?.playlistTags).toEqual(["#archive", "#darkwave", "#post_punk"]);
    expect(sources.get("ada")?.sourceTags).toEqual([{ tag: "#post_punk", weight: 2 }]);
    expect(sources.get("bea")?.playlistTags).toEqual(["#rock", "#darkwave"]);
  });

  it("leaves playlist tags unchanged when the move fails", async () => {
    const { sources, memory } = sourceMemory([
      { artistId: "ada", artistName: "Ada", playlistTags: ["#post_punk", "#rock"], sourceTags: [] },
    ]);
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
        addTracks: async () => {
          throw new Error("Add failed");
        },
        removeTracks: async () => {},
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    controller.chooseArtist("ada", "post");
    const outcome = await controller.confirmCompare();
    expect(outcome.failed.length).toBeGreaterThan(0);
    expect(sources.get("ada")?.playlistTags).toEqual(["#post_punk", "#rock"]);
  });

  it("updates playlist tags after a retry finishes the move", async () => {
    const { sources, memory } = sourceMemory([
      { artistId: "ada", artistName: "Ada", playlistTags: ["#post_punk", "#rock"], sourceTags: [] },
    ]);
    let failAdd = true;
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
        addTracks: async () => {
          if (failAdd) throw new Error("Add failed");
        },
        removeTracks: async () => {},
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    controller.chooseArtist("ada", "post");
    await controller.confirmCompare();
    expect(sources.get("ada")?.playlistTags).toEqual(["#post_punk", "#rock"]);
    failAdd = false;
    const retried = await controller.retryCompare();
    expect(retried.failed).toEqual([]);
    expect(sources.get("ada")?.playlistTags).toEqual(["#post_punk"]);
  });

  it("merges compare playlists that will be created with the same name", async () => {
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: sourceMemory([]).memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    expect(controller.createComparePlaylist("ada", { name: "My playlist 1", tags: ["#archive1", "#archive2"] })).not.toBe(false);
    expect(controller.createComparePlaylist("bea", { name: " my playlist 1 ", tags: ["#archive3"] })).not.toBe(false);
    const review = await controller.loadCompare();
    expect(review?.creates).toEqual([
      { key: review?.creates?.[0]?.key, name: "My playlist 1", tags: ["#archive1", "#archive2", "#archive3"] },
    ]);
    expect(review?.choices).toEqual({ ada: review?.creates?.[0]?.key, bea: review?.creates?.[0]?.key });
  });

  it("updates a compare playlist that will be created", async () => {
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: sourceMemory([]).memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    expect(controller.createComparePlaylist("ada", { name: "My playlist 1", tags: ["#archive1"] })).not.toBe(false);
    const key = (await controller.loadCompare())?.creates?.[0]?.key;
    expect(controller.updateComparePlaylist(key!, { name: "Night mix", tags: [] })).not.toBe(false);
    expect((await controller.loadCompare())?.creates).toEqual([
      { key, name: "Night mix", tags: [] },
    ]);
    expect(controller.updateComparePlaylist(key!, { name: "Post Punk", tags: ["#archive1"] })).toBe(false);
    expect((await controller.loadCompare())?.creates).toEqual([
      { key, name: "Night mix", tags: [] },
    ]);
  });

  it("returns artists to ask, skipped, or ready when a created playlist is removed", async () => {
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: sourceMemory([]).memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    controller.chooseArtist("bea", "skip");
    expect(controller.createComparePlaylist("ada", { name: "My playlist 1", tags: ["#archive1"] })).not.toBe(false);
    const key = (await controller.loadCompare())?.creates?.[0]?.key;
    controller.chooseArtist("bea", key!);
    expect((await controller.loadCompare())?.choices).toEqual({ ada: key, bea: key });
    expect(controller.removeComparePlaylist(key!)).not.toBe(false);
    expect((await controller.loadCompare())?.creates).toEqual([]);
    expect((await controller.loadCompare())?.choices).toEqual({ bea: "skip" });

    controller.chooseArtist("ada", "post");
    expect(controller.createComparePlaylist("ada", { name: "Night mix", tags: [] })).not.toBe(false);
    const next = (await controller.loadCompare())?.creates?.[0]?.key;
    expect(controller.removeComparePlaylist(next!)).not.toBe(false);
    expect((await controller.loadCompare())?.choices).toEqual({ ada: "post", bea: "skip" });
  });

  it("refuses a compare playlist name that already exists in the library", async () => {
    const controller = createController({
      library: {
        ...library(),
        listPlaylists: async () => playlists,
        getItems: async (id: string) => itemsFor(id),
      } as never,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: sourceMemory([]).memory as never,
      tutorialStorage: storage(),
    });
    await controller.compare([]);
    expect(controller.createComparePlaylist("ada", { name: "Post Punk", tags: ["#archive1"] })).toBe(false);
    expect((await controller.loadCompare())?.creates).toEqual([]);
  });
});

describe("createController genre tags", () => {
  it("saves edited genre tags and keeps the weights of tags that stay", async () => {
    const sources = new Map([["ada", {
      providerId: "library",
      artistId: "ada",
      artistName: "Ada",
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#gothic_rock", weight: 2 }, { tag: "#post_punk", weight: 4 }],
      updatedAt: "t",
    }]]);
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
        saveArtistSource: async (record: { artistId: string }) => void sources.set(record.artistId, record as never),
      } as never,
      tutorialStorage: storage(),
    });
    await controller.saveArtistGenres([{ artistId: "ada", tags: ["#post_punk", "#darkwave"] }]);
    expect(sources.get("ada")).toMatchObject({
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#darkwave", weight: 1 }, { tag: "#post_punk", weight: 4 }],
    });
  });

  it("adds an artist that is not already saved", async () => {
    const sources = new Map<string, {
      providerId: string;
      artistId: string;
      artistName: string;
      playlistTags: string[];
      sourceTags: Array<{ tag: string; weight: number }>;
      updatedAt: string;
    }>();
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
        saveArtistSource: async (record: { artistId: string }) => void sources.set(record.artistId, record as never),
        exportAll: async () => ({
          version: 1 as const,
          artistTags: [],
          groupTags: [],
          trackTags: [],
          artistSources: [...sources.values()],
        }),
      } as never,
      tutorialStorage: storage(),
    });
    expect(await controller.addArtist({ name: "  Ploho  ", tags: ["post_punk", "#darkwave"] })).toBe(true);
    const saved = [...sources.values()];
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      artistName: "Ploho",
      playlistTags: [],
      sourceTags: [{ tag: "#darkwave", weight: 1 }, { tag: "#post_punk", weight: 1 }],
    });
    expect(saved[0]?.artistId).toBeTruthy();
  });

  it("does not add an artist whose name is already saved", async () => {
    const sources = new Map([["ada", {
      providerId: "library",
      artistId: "ada",
      artistName: "Ploho",
      playlistTags: ["#post_punk"],
      sourceTags: [{ tag: "#post_punk", weight: 2 }],
      updatedAt: "t",
    }]]);
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: {
        getArtistSource: async (_provider: string, id: string) => sources.get(id) ?? null,
        saveArtistSource: async (record: { artistId: string }) => void sources.set(record.artistId, record as never),
        exportAll: async () => ({
          version: 1 as const,
          artistTags: [],
          groupTags: [],
          trackTags: [],
          artistSources: [...sources.values()],
        }),
      } as never,
      tutorialStorage: storage(),
    });
    expect(await controller.addArtist({ name: " ploho ", tags: ["#coldwave"] })).toBe(false);
    expect([...sources.values()]).toEqual([{
      providerId: "library",
      artistId: "ada",
      artistName: "Ploho",
      playlistTags: ["#post_punk"],
      sourceTags: [{ tag: "#post_punk", weight: 2 }],
      updatedAt: "t",
    }]);
  });

  it("forgets a saved artist and the tags remembered for them", async () => {
    const memory = await openMemory();
    await memory.saveArtistSource({
      providerId: "library",
      artistId: "ada",
      artistName: "Ada",
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
      updatedAt: "t",
    });
    await memory.saveArtistSource({
      providerId: "library",
      artistId: "bob",
      artistName: "Bob",
      playlistTags: [],
      sourceTags: [{ tag: "#coldwave", weight: 1 }],
      updatedAt: "t",
    });
    await memory.saveArtist({
      providerId: "library",
      artistId: "ada",
      artistName: "Ada",
      tags: ["#saved"],
      updatedAt: "t",
    });
    await memory.saveGroup({
      providerId: "library",
      artistIds: ["ada", "bob"],
      tags: ["#group"],
      updatedAt: "t",
    });
    const controller = createController({
      library: library(),
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory,
      tutorialStorage: storage(),
    });
    await controller.removeArtist("ada");
    const file = await memory.exportAll();
    expect(file.artistSources.map((record) => record.artistId)).toEqual(["bob"]);
    expect(file.artistTags).toEqual([]);
    expect(file.groupTags).toEqual([]);
  });
});
