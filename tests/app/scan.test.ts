import { describe, expect, it, vi } from "vitest";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";
import { scanPlaylist } from "../../src/app/scan";
import type { GenreSource } from "../../src/genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import type { TagMemory } from "../../src/memory/types";

function memory(groups: Array<{ providerId: string; artistIds: string[]; tags: string[]; updatedAt: string }> = []): TagMemory {
  const sources = new Map<string, Awaited<ReturnType<TagMemory["getArtistSource"]>>>();
  return {
    async getArtist() {
      return null;
    },
    async getGroup(_providerId, artistIds) {
      return groups.find((group) => group.artistIds.join() === [...artistIds].sort().join()) ?? null;
    },
    async getTrack() {
      return null;
    },
    async getArtistSource(_providerId, artistId) {
      return sources.get(artistId) ?? null;
    },
    async saveArtist() {},
    async saveGroup() {},
    async saveTrack() {},
    async saveArtistSource(record) {
      sources.set(record.artistId, record);
    },
    async deleteTrack() {},
    async replaceAll() {},
    async exportAll() {
      return { version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [...sources.values()].filter((record) => record !== null) };
    },
  };
}

const track: LibraryItem = {
  id: "t1",
  name: "Song",
  kind: "track",
  artists: [{ id: "a", name: "Artist" }],
};

describe("scanPlaylist", () => {
  it("asks the genre source even when a group choice was saved", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#pop", weight: 1 }]);
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => true, getArtistTags };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [];
      },
      async getItems() {
        return [track];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const progress: string[] = [];
    const context = await scanPlaylist({
      provider,
      genres,
      memory: memory([{ providerId: "library", artistIds: ["a"], tags: ["#post_punk"], updatedAt: "t" }]),
      sourcePlaylistId: "source",
      onProgress: (message) => progress.push(message),
    });
    expect(progress[0]).toBe("Reading the source playlist.");
    expect(progress.at(-1)).toBe("Putting the sort together.");
    expect(progress.some((message) => message.startsWith("Looking up genres"))).toBe(true);
    expect(getArtistTags).toHaveBeenCalledWith("Artist");
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual(["#pop"]);
  });

  it("asks the genre source even when a group choice was saved earlier", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#pop", weight: 1 }]);
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => true, getArtistTags };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [];
      },
      async getItems() {
        return [track];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const context = await scanPlaylist({
      provider,
      genres,
      memory: memory([{ providerId: "library", artistIds: ["a"], tags: ["#post_punk"], updatedAt: "t" }]),
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).toHaveBeenCalledWith("Artist");
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual(["#pop"]);
  });

  it("asks the genre source for a source artist who was not found in the tagged playlists", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#cold_wave", weight: 4 }]);
    const genres: GenreSource = {
      id: "genres",
      label: "Genres",
      isConfigured: () => true,
      getArtistTags,
    };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [{ id: "dest", name: "Dest", description: "#post_punk", trackCount: 0, canAddTracks: true } satisfies PlaylistSummary];
      },
      async getItems(id) {
        return id === "source" ? [track] : [];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const saved = memory();
    const context = await scanPlaylist({ provider, genres, memory: saved, sourcePlaylistId: "source" });
    expect(getArtistTags).toHaveBeenCalledWith("Artist");
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual(["#cold_wave"]);
    expect(await saved.getArtistSource("library", "a")).toMatchObject({
      artistId: "a",
      sourceTags: [{ tag: "#cold_wave", weight: 4 }],
    });
  });

  it("keeps asking when the genre lookup for a source artist fails", async () => {
    const getArtistTags = vi.fn(async () => {
      throw new Error("down");
    });
    const genres: GenreSource = {
      id: "genres",
      label: "Genres",
      isConfigured: () => true,
      getArtistTags,
    };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [{ id: "dest", name: "Dest", description: "#post_punk", trackCount: 0, canAddTracks: true } satisfies PlaylistSummary];
      },
      async getItems(id) {
        return id === "source" ? [track] : [];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const context = await scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source" });
    expect(getArtistTags).toHaveBeenCalledWith("Artist");
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual([]);
    expect(context.plan.lookupFailed).toBe(1);
  });

  it("looks up genres for the main artist and skips a guest", async () => {
    const asked: string[] = [];
    const getArtistTags = vi.fn(async (name: string) => {
      asked.push(name);
      return [{ tag: "#pop", weight: 1 }];
    });
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => true, getArtistTags };
    const collaboration: LibraryItem = {
      id: "t2",
      name: "Duet",
      kind: "track",
      artists: [
        { id: "a", name: "Artist" },
        { id: "b", name: "Guest" },
      ],
    };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [];
      },
      async getItems() {
        return [collaboration];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    await scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source" });
    expect(asked).toEqual(["Artist"]);
  });

  it("leaves out a playlist with an excluded tag and does not use that tag", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [track] : []));
    const playlists: PlaylistSummary[] = [
      { id: "keep", name: "Keep", description: "#post_punk", trackCount: 0, canAddTracks: true },
      { id: "archive", name: "Archive", description: "#archive", trackCount: 0, canAddTracks: true },
    ];
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return playlists;
      },
      getItems,
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => false, getArtistTags: async () => [] };
    const saved = memory([{ providerId: "library", artistIds: ["a"], tags: ["#archive", "#post_punk"], updatedAt: "t" }]);
    const context = await scanPlaylist({
      provider,
      genres,
      memory: saved,
      sourcePlaylistId: "source",
      excluded: ["#archive"],
    });
    expect(getItems.mock.calls.map((call) => call[0])).toEqual(["source", "keep", "archive"]);
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.tags).toEqual([]);
  });

  it("skips only a source track that already lives in an excluded playlist", async () => {
    const held = { id: "t-held", name: "Instrumental", kind: "track" as const, artists: [{ id: "a", name: "Artist" }] };
    const free = { id: "t-free", name: "Song", kind: "track" as const, artists: [{ id: "a", name: "Artist" }] };
    const playlists: PlaylistSummary[] = [
      { id: "hip", name: "Hip Hop", description: "#hip_hop", trackCount: 0, canAddTracks: true },
      { id: "inst", name: "Instrumental", description: "#instrumental", trackCount: 1, canAddTracks: true },
    ];
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return playlists;
      },
      async getItems(id: string) {
        if (id === "source") return [held, free];
        if (id === "inst") return [held];
        return [];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => false, getArtistTags: async () => [] };
    const saved = memory([{ providerId: "library", artistIds: ["a"], tags: ["#hip_hop"], updatedAt: "t" }]);
    const context = await scanPlaylist({
      provider,
      genres,
      memory: saved,
      sourcePlaylistId: "source",
      excluded: ["#instrumental"],
    });
    expect(context.plan.rows.find((row) => row.item.id === "t-held")).toMatchObject({ state: "skipped", skipReason: "excluded" });
    expect(context.plan.rows.find((row) => row.item.id === "t-free")?.state).not.toBe("skipped");
  });

  it("only reads playlists that have a tag in the description", async () => {
    const getItems = vi.fn(async (id: string) => (id === "source" ? [track] : []));
    const playlists: PlaylistSummary[] = [
      { id: "tagged", name: "Tagged", description: "#post_punk", trackCount: 0, canAddTracks: true },
      { id: "plain", name: "Plain", description: "my favourites", trackCount: 0, canAddTracks: true },
      { id: "theirs", name: "Theirs", description: "#pop", trackCount: 0, canAddTracks: false },
    ];
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return playlists;
      },
      getItems,
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => false, getArtistTags: async () => [] };
    await scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source" });
    expect(getItems.mock.calls.map((call) => call[0])).toEqual(["source", "tagged"]);
  });

  it("stops before reading playlists when the signal is already aborted", async () => {
    const getItems = vi.fn(async () => [track]);
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      async listPlaylists() {
        return [];
      },
      getItems,
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      async addTracks() {},
      async removeTracks() {},
    };
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => false, getArtistTags: async () => [] };
    await expect(
      scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source", signal: AbortSignal.abort() }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(getItems).not.toHaveBeenCalled();
  });
});
