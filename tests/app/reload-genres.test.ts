import { describe, expect, it, vi } from "vitest";
import { reloadGenres } from "../../src/app/reload-genres";
import { scanPlaylist } from "../../src/app/scan";
import type { GenreSource } from "../../src/genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import type { ArtistSourceRecord, TagMemory } from "../../src/memory/types";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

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
    replaceAll: async () => {},
    exportAll: async () => ({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [...sources.values()] }),
  };
  return { store, sources };
}

const playlist = (id: string, description: string): PlaylistSummary => ({
  id,
  name: id,
  description,
  trackCount: null,
  canAddTracks: true,
});

const song = (id: string, artistId: string, name: string): LibraryItem => ({
  id,
  name: id,
  kind: "track",
  artists: [{ id: artistId, name }],
});

describe("reloadGenres", () => {
  it("reads only tagged playlists, asks each artist once, and saves playlist tags with source tags", async () => {
    const asked: string[] = [];
    const genres: GenreSource = {
      id: "g",
      label: "G",
      isConfigured: () => true,
      async getArtistTags(name) {
        asked.push(name);
        if (name === "Guest") throw new Error("down");
        return name === "The Clash" ? [{ tag: "#post_punk", weight: 3 }, { tag: "#punk", weight: 1 }] : [];
      },
    };
    const getItems = vi.fn(async (id: string) => {
      if (id === "punk") return [song("old", "clash", "The Clash"), song("feat", "guest", "Guest")];
      if (id === "jazz") return [song("jazz", "miles", "Miles Davis")];
      if (id === "followed") return [song("theirs", "other", "Other Act")];
      return [song("plain", "solo", "Solo Act")];
    });
    const provider = {
      id: "library",
      tagging: testTagging,
      getItems,
    } as unknown as LibraryProvider;
    const saved = memory();
    const progress: string[] = [];
    const result = await reloadGenres({
      provider,
      genres,
      memory: saved.store,
      playlists: [
        playlist("punk", "#punk_rock"),
        playlist("mix", ""),
        playlist("jazz", "Late #jazz"),
        { ...playlist("followed", "#post_punk"), canAddTracks: false, owned: false },
      ],
      onProgress: (message) => progress.push(message),
      now: "t",
    });
    expect(getItems.mock.calls.map((call) => call[0])).toEqual(["punk", "jazz"]);
    expect(asked).toEqual(["The Clash", "Guest", "Miles Davis"]);
    expect(saved.sources.get("clash")).toEqual({
      providerId: "library",
      artistId: "clash",
      artistName: "The Clash",
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#post_punk", weight: 3 }, { tag: "#punk", weight: 1 }],
      updatedAt: "t",
    });
    expect(saved.sources.get("guest")?.playlistTags).toEqual(["#punk_rock"]);
    expect(saved.sources.get("guest")?.sourceTags).toEqual([]);
    expect(saved.sources.get("solo")).toBeUndefined();
    expect(saved.sources.get("miles")?.playlistTags).toEqual(["#jazz"]);
    expect(result).toEqual({ artists: 3, lookupFailed: 1 });
    expect(progress.filter((message) => message.startsWith("Reading playlists"))).toEqual([
      "Reading playlists, 1 of 2: punk.",
      "Reading playlists, 2 of 2: jazz.",
    ]);
    expect(progress.some((message) => message.startsWith("Looking up genres"))).toBe(true);
  });

  it("reads only the main artist of a collaboration", async () => {
    const asked: string[] = [];
    const genres: GenreSource = {
      id: "g",
      label: "G",
      isConfigured: () => true,
      async getArtistTags(name) {
        asked.push(name);
        return [];
      },
    };
    const provider = {
      id: "library",
      tagging: testTagging,
      getItems: async () => [{
        id: "feat",
        name: "feat",
        kind: "track" as const,
        artists: [
          { id: "clash", name: "The Clash" },
          { id: "guest", name: "Guest" },
        ],
      }],
    } as unknown as LibraryProvider;
    const saved = memory();
    const result = await reloadGenres({
      provider,
      genres,
      memory: saved.store,
      playlists: [playlist("punk", "#punk_rock")],
      now: "t",
    });
    expect(asked).toEqual(["The Clash"]);
    expect(saved.sources.get("clash")?.playlistTags).toEqual(["#punk_rock"]);
    expect(saved.sources.get("guest")).toBeUndefined();
    expect(result.artists).toBe(1);
  });

  it("keeps source tags already saved when a later reload cannot reach the source", async () => {
    const saved = memory([
      {
        providerId: "library",
        artistId: "clash",
        artistName: "The Clash",
        playlistTags: ["#old"],
        sourceTags: [{ tag: "#punk", weight: 2 }],
        updatedAt: "before",
      },
    ]);
    const genres: GenreSource = {
      id: "g",
      label: "G",
      isConfigured: () => true,
      async getArtistTags() {
        throw new Error("down");
      },
    };
    const provider = {
      id: "library",
      tagging: testTagging,
      getItems: async () => [song("old", "clash", "The Clash")],
    } as unknown as LibraryProvider;
    await reloadGenres({
      provider,
      genres,
      memory: saved.store,
      playlists: [playlist("punk", "#punk_rock")],
      now: "after",
    });
    expect(saved.sources.get("clash")).toMatchObject({
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#punk", weight: 2 }],
      updatedAt: "after",
    });
  });

  it("writes each artist as soon as that artist is looked up", async () => {
    const saved = memory();
    let clashSavedBeforeMiles = false;
    const genres: GenreSource = {
      id: "g",
      label: "G",
      isConfigured: () => true,
      async getArtistTags(name) {
        if (name === "Miles Davis") {
          clashSavedBeforeMiles = saved.sources.get("clash")?.sourceTags[0]?.tag === "#punk";
        }
        return name === "The Clash" ? [{ tag: "#punk", weight: 1 }] : [];
      },
    };
    const provider = {
      id: "library",
      tagging: testTagging,
      getItems: async (id: string) => id === "punk"
        ? [song("old", "clash", "The Clash")]
        : [song("jazz", "miles", "Miles Davis")],
    } as unknown as LibraryProvider;
    await reloadGenres({
      provider,
      genres,
      memory: saved.store,
      playlists: [playlist("punk", "#punk_rock"), playlist("jazz", "#jazz")],
      now: "t",
    });
    expect(clashSavedBeforeMiles).toBe(true);
    expect(saved.sources.get("miles")?.playlistTags).toEqual(["#jazz"]);
  });

  it("keeps artists already written when reload is stopped", async () => {
    const saved = memory();
    const stop = new AbortController();
    const genres: GenreSource = {
      id: "g",
      label: "G",
      isConfigured: () => true,
      async getArtistTags(name) {
        if (name === "Miles Davis") {
          stop.abort();
          const error = new Error("Stopped.");
          error.name = "AbortError";
          throw error;
        }
        return [{ tag: "#punk", weight: 1 }];
      },
    };
    const provider = {
      id: "library",
      tagging: testTagging,
      getItems: async (id: string) => id === "punk"
        ? [song("old", "clash", "The Clash")]
        : [song("jazz", "miles", "Miles Davis")],
    } as unknown as LibraryProvider;
    await expect(reloadGenres({
      provider,
      genres,
      memory: saved.store,
      playlists: [playlist("punk", "#punk_rock"), playlist("jazz", "#jazz")],
      signal: stop.signal,
      now: "t",
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(saved.sources.get("clash")?.sourceTags).toEqual([{ tag: "#punk", weight: 1 }]);
    expect(saved.sources.get("miles")).toBeUndefined();
  });
});

describe("scanPlaylist with saved genres", () => {
  it("uses the saved tags and does not ask the genre source", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#pop", weight: 9 }]);
    const saved = memory([
      {
        providerId: "library",
        artistId: "clash",
        artistName: "The Clash",
        playlistTags: [],
        sourceTags: [{ tag: "#post_punk", weight: 4 }, { tag: "#punk", weight: 1 }],
        updatedAt: "t",
      },
    ]);
    const provider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      listPlaylists: async () => [playlist("source", "")],
      getItems: async () => [song("new", "clash", "The Clash")],
    } as unknown as LibraryProvider;
    const context = await scanPlaylist({
      provider,
      genres: { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memory: saved.store,
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).not.toHaveBeenCalled();
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual(["#post_punk", "#punk"]);
    expect(context.plan.lookupFailed).toBeUndefined();
  });

  it("asks when the saved playlist tag is missing from the saved genre list", async () => {
    const getArtistTags = vi.fn(async () => []);
    const saved = memory([
      {
        providerId: "library",
        artistId: "clash",
        artistName: "The Clash",
        playlistTags: ["#punk_rock"],
        sourceTags: [{ tag: "#indie", weight: 1 }],
        updatedAt: "t",
      },
    ]);
    const provider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      listPlaylists: async () => [playlist("source", ""), playlist("punk", "#punk_rock")],
      getItems: async (id: string) => (id === "source" ? [song("new", "clash", "The Clash")] : [song("old", "clash", "The Clash")]),
    } as unknown as LibraryProvider;
    const context = await scanPlaylist({
      provider,
      genres: { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memory: saved.store,
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).not.toHaveBeenCalled();
    expect(context.plan.rows[0]?.state).toBe("ask");
    expect(context.plan.rows[0]?.suggestions).toEqual(["#punk_rock", "#indie"]);
  });

  it("sorts from a saved playlist tag that the saved genre list also has", async () => {
    const getArtistTags = vi.fn(async () => []);
    const saved = memory([
      {
        providerId: "library",
        artistId: "clash",
        artistName: "The Clash",
        playlistTags: ["#punk_rock"],
        sourceTags: [{ tag: "#punk_rock", weight: 3 }, { tag: "#indie", weight: 1 }],
        updatedAt: "t",
      },
    ]);
    const provider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      listPlaylists: async () => [playlist("source", ""), playlist("punk", "#punk_rock")],
      getItems: async (id: string) => (id === "source" ? [song("new", "clash", "The Clash")] : [song("old", "clash", "The Clash")]),
    } as unknown as LibraryProvider;
    const context = await scanPlaylist({
      provider,
      genres: { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memory: saved.store,
      sourcePlaylistId: "source",
    });
    expect(getArtistTags).not.toHaveBeenCalled();
    expect(context.plan.rows[0]?.state).toBe("ready");
    expect(context.plan.rows[0]?.tags).toEqual(["#punk_rock"]);
  });
});
