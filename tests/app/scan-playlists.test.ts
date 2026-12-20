import { describe, expect, it, vi } from "vitest";
import { scanPlaylist } from "../../src/app/scan";
import type { GenreSource } from "../../src/genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import type { ArtistSourceRecord, TagMemory } from "../../src/memory/types";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

const noMemory: TagMemory = {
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
  exportAll: async () => ({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [] }),
};

const song = (id: string, ...artists: Array<[string, string]>): LibraryItem => ({
  id,
  name: id,
  kind: "track",
  artists: artists.map(([artistId, name]) => ({ id: artistId, name })),
});

const clash: [string, string] = ["clash", "The Clash"];
const playlist = (id: string, description: string): PlaylistSummary => ({
  id,
  name: id,
  description,
  trackCount: null,
  canAddTracks: true,
});

function memoryWith(sources: ArtistSourceRecord[]): TagMemory {
  const byId = new Map(sources.map((record) => [record.artistId, record]));
  return { ...noMemory, getArtistSource: async (_provider, id) => byId.get(id) ?? null };
}

function scan(
  contents: Record<string, LibraryItem[]>,
  playlists: PlaylistSummary[],
  genres?: GenreSource,
  memory: TagMemory = noMemory,
) {
  const provider = {
    id: "library",
    label: "Library",
    tagging: testTagging,
    brand: testBrand,
    listPlaylists: async () => playlists,
    getItems: async (id: string) => contents[id] ?? [],
  } as unknown as LibraryProvider;
  return scanPlaylist({
    provider,
    genres: genres ?? { id: "g", label: "G", isConfigured: () => false, getArtistTags: async () => [] },
    memory,
    sourcePlaylistId: "source",
  });
}

const clashSource = (sourceTags: ArtistSourceRecord["sourceTags"], playlistTags: string[] = ["#punk_rock"]): ArtistSourceRecord => ({
  providerId: "library",
  artistId: "clash",
  artistName: "The Clash",
  playlistTags,
  sourceTags,
  updatedAt: "t",
});

describe("an artist who is already in a tagged playlist", () => {
  it("asks when the playlist tag is missing from the saved genre list", async () => {
    const getArtistTags = vi.fn(async () => []);
    const context = await scan(
      { source: [song("new", clash)], punk: [song("old", clash)] },
      [playlist("source", ""), playlist("punk", "Punk #punk_rock")],
      { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memoryWith([clashSource([{ tag: "#indie", weight: 1 }])]),
    );
    const row = context.plan.rows[0]!;
    expect(row.state).toBe("ask");
    expect(row.suggestions).toEqual(["#punk_rock", "#indie"]);
    expect(getArtistTags).not.toHaveBeenCalled();
  });

  it("is sorted into that playlist without asking when the genre list also has the tag", async () => {
    const getArtistTags = vi.fn(async () => []);
    const context = await scan(
      { source: [song("new", clash)], punk: [song("old", clash)] },
      [playlist("source", ""), playlist("punk", "Punk #punk_rock")],
      { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memoryWith([clashSource([{ tag: "#punk_rock", weight: 3 }])]),
    );
    const row = context.plan.rows[0]!;
    expect(row.state).toBe("ready");
    expect(row.tags).toEqual(["#punk_rock"]);
    expect(row.destinations).toEqual([{ kind: "existing", playlistId: "punk", name: "punk", alreadyPresent: false }]);
    expect(context.plan.creates).toEqual([]);
    expect(getArtistTags).not.toHaveBeenCalled();
  });

  it("goes only to tagged playlists whose tag is also in the genre list", async () => {
    const context = await scan(
      { source: [song("new", clash)], punk: [song("a", clash)], postpunk: [song("b", clash)], jazz: [song("c", ["miles", "Miles"])] },
      [playlist("source", ""), playlist("punk", "#punk_rock"), playlist("postpunk", "#post_punk"), playlist("jazz", "#jazz")],
      undefined,
      memoryWith([clashSource([{ tag: "#punk_rock", weight: 3 }], ["#punk_rock", "#post_punk"])]),
    );
    const row = context.plan.rows[0]!;
    expect(row.tags).toEqual(["#punk_rock"]);
    expect(row.destinations.map((destination) => (destination.kind === "existing" ? destination.playlistId : ""))).toEqual([
      "punk",
    ]);
  });

  it("is not taken from the source playlist itself, or from a playlist without tags or one that cannot be written", async () => {
    const readOnly = { ...playlist("followed", "#punk_rock"), canAddTracks: false };
    const context = await scan(
      { source: [song("new", clash), song("again", clash)], plain: [song("a", clash)], followed: [song("b", clash)] },
      [playlist("source", "#punk_rock"), playlist("plain", "no tags"), readOnly],
    );
    expect(context.plan.rows.map((row) => row.state)).toEqual(["ask", "ask"]);
  });

  it("does not treat a guest on a collaboration as already in that playlist", async () => {
    const context = await scan(
      {
        source: [song("solo", ["guest", "Guest"])],
        punk: [song("feat", clash, ["guest", "Guest"])],
      },
      [playlist("source", ""), playlist("punk", "#punk_rock")],
      undefined,
      memoryWith([
        {
          providerId: "library",
          artistId: "guest",
          artistName: "Guest",
          playlistTags: [],
          sourceTags: [{ tag: "#punk_rock", weight: 3 }],
          updatedAt: "t",
        },
      ]),
    );
    expect(context.plan.rows[0]?.state).toBe("ask");
  });

  it("sorts a track by the main artist already in a tagged playlist, even when a guest is in none", async () => {
    const getArtistTags = vi.fn(async () => [{ tag: "#indie", weight: 1 }]);
    const context = await scan(
      { source: [song("feat", clash, ["guest", "Guest"])], punk: [song("old", clash)] },
      [playlist("source", ""), playlist("punk", "#punk_rock")],
      { id: "g", label: "G", isConfigured: () => true, getArtistTags },
      memoryWith([clashSource([{ tag: "#punk_rock", weight: 3 }])]),
    );
    const row = context.plan.rows[0]!;
    expect(row.state).toBe("ready");
    expect(row.tags).toEqual(["#punk_rock"]);
    expect(getArtistTags).not.toHaveBeenCalled();
  });
});
