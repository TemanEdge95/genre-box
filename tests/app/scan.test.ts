import { describe, expect, it, vi } from "vitest";
import { scanPlaylist } from "../../src/app/scan";
import type { GenreSource } from "../../src/genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import type { TagMemory } from "../../src/memory/types";

function memory(groups: Array<{ providerId: string; artistIds: string[]; tags: string[]; updatedAt: string }> = []): TagMemory {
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
    async saveArtist() {},
    async saveGroup() {},
    async saveTrack() {},
    async replaceAll() {},
    async exportAll() {
      return { version: 1, artistTags: [], groupTags: [], trackTags: [] };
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
  it("does not ask the genre source when the group is already saved", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#pop", weight: 1 }]);
    const genres: GenreSource = { id: "genres", label: "Genres", isConfigured: () => true, getArtistTags };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      async getAccount() {
        return null;
      },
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
    };
    const context = await scanPlaylist({
      provider,
      genres,
      memory: memory([{ providerId: "library", artistIds: ["a"], tags: ["#post_punk"], updatedAt: "t" }]),
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).not.toHaveBeenCalled();
    expect(context.plan.rows[0]?.tags).toEqual(["#post_punk"]);
  });

  it("asks the genre source when an artist is new and keeps scanning if it throws", async () => {
    const genres: GenreSource = {
      id: "genres",
      label: "Genres",
      isConfigured: () => true,
      async getArtistTags() {
        throw new Error("down");
      },
    };
    const provider: LibraryProvider = {
      id: "library",
      label: "Library",
      async getAccount() {
        return null;
      },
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
    };
    const context = await scanPlaylist({ provider, genres, memory: memory(), sourcePlaylistId: "source" });
    expect(context.plan.rows[0]?.state).toBe("ask");
  });
});
