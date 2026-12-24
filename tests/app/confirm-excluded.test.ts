import { describe, expect, it, vi } from "vitest";
import { createController } from "../../src/app/controller";
import type { LibraryProvider, LibrarySetup } from "../../src/library/types";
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
  return {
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
  };
}

const song = { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] };

describe("confirm rechecks excluded genres", () => {
  it("does not add a sort track to a playlist excluded after the plan was saved", async () => {
    const saved = storage();
    const addTracks = vi.fn(async () => {});
    const playlists = [
      { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true },
      { id: "hardcore", name: "post-hardcore", description: "#post_hardcore", trackCount: 0, canAddTracks: true },
      { id: "covers", name: "Covers", description: "#covers", trackCount: 0, canAddTracks: true },
    ];
    const controller = createController({
      library: {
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
          return playlists;
        },
        async getItems(id: string) {
          return id === "source" ? [song] : [];
        },
        async createPlaylist() {
          throw new Error("unused");
        },
        addTracks,
        async removeTracks() {},
      } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory() as never,
      tutorialStorage: saved,
    });
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_hardcore", "#covers"], "artist");
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#covers"]));
    await controller.confirm();
    expect(addTracks).toHaveBeenCalledWith("hardcore", ["t1"]);
    expect(addTracks).not.toHaveBeenCalledWith("covers", ["t1"]);
  });

  it("does not sort a track that is already in a playlist excluded after the plan was saved", async () => {
    const saved = storage();
    const addTracks = vi.fn(async () => {});
    const playlists = [
      { id: "source", name: "Source", description: "", trackCount: 1, canAddTracks: true },
      { id: "hardcore", name: "post-hardcore", description: "#post_hardcore", trackCount: 0, canAddTracks: true },
      { id: "covers", name: "Covers", description: "#covers", trackCount: 1, canAddTracks: true },
    ];
    const controller = createController({
      library: {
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
          return playlists;
        },
        async getItems(id: string) {
          return id === "source" || id === "covers" ? [song] : [];
        },
        async createPlaylist() {
          throw new Error("unused");
        },
        addTracks,
        async removeTracks() {},
      } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory() as never,
      tutorialStorage: saved,
    });
    await controller.scan("source");
    await controller.saveRow("t1", ["#post_hardcore"], "artist");
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#covers"]));
    await controller.confirm();
    expect(addTracks).not.toHaveBeenCalled();
  });

  it("does not write a compare move into or out of a playlist excluded after the review", async () => {
    const saved = storage();
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const playlists = [
      { id: "hardcore", name: "post-hardcore", description: "#post_hardcore", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "covers", name: "Covers", description: "#covers", trackCount: 1, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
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
          return playlists;
        },
        async getItems() {
          return [song];
        },
        async createPlaylist() {
          throw new Error("unused");
        },
        addTracks,
        removeTracks,
      } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory() as never,
      tutorialStorage: saved,
    });
    await controller.compare([]);
    controller.chooseArtist("ada", "covers");
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#covers"]));
    await controller.confirmCompare();
    expect(addTracks).not.toHaveBeenCalled();
    expect(removeTracks).not.toHaveBeenCalled();
  });

  it("does not move a compare track that already lives in an excluded playlist", async () => {
    const saved = storage();
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const held = { id: "t2", name: "Instrumental", kind: "track" as const, artists: [{ id: "ada", name: "Ada" }] };
    const playlists = [
      { id: "hardcore", name: "post-hardcore", description: "#post_hardcore", trackCount: 2, canAddTracks: true, revision: "r1" },
      { id: "covers", name: "Covers", description: "#covers", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "inst", name: "Instrumental", description: "#instrumental", trackCount: 1, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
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
          return playlists;
        },
        async getItems(id: string) {
          if (id === "hardcore") return [song, held];
          if (id === "covers") return [song];
          if (id === "inst") return [held];
          return [];
        },
        async createPlaylist() {
          throw new Error("unused");
        },
        addTracks,
        removeTracks,
      } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory() as never,
      tutorialStorage: saved,
    });
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#instrumental"]));
    const review = await controller.compare(["#instrumental"]);
    expect(review.groups[0]?.heldTracks?.map((track) => track.id)).toEqual(["t2"]);
    controller.chooseArtist("ada", "covers");
    await controller.confirmCompare();
    expect(addTracks).not.toHaveBeenCalledWith("covers", ["t2"]);
    expect(removeTracks).not.toHaveBeenCalledWith("hardcore", ["t2"]);
  });

  it("does not move an artist into a playlist excluded after the review", async () => {
    const saved = storage();
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const playlists = [
      { id: "hardcore", name: "post-hardcore", description: "#post_hardcore", trackCount: 1, canAddTracks: true, revision: "r1" },
      { id: "covers", name: "Covers", description: "#covers", trackCount: 0, canAddTracks: true, revision: "r1" },
    ];
    const controller = createController({
      library: {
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
          return playlists;
        },
        async getItems(id: string) {
          return id === "hardcore" ? [song] : [];
        },
        async createPlaylist() {
          throw new Error("unused");
        },
        addTracks,
        removeTracks,
      } as unknown as LibraryProvider & LibrarySetup,
      genres: { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
      memory: memory() as never,
      tutorialStorage: saved,
    });
    await controller.move([]);
    controller.chooseMoveArtist("ada", "covers");
    saved.setItem("genre-box.excluded-tags", JSON.stringify(["#covers"]));
    await controller.confirmMove();
    expect(addTracks).not.toHaveBeenCalled();
    expect(removeTracks).not.toHaveBeenCalled();
  });
});
