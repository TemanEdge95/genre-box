import { describe, expect, it } from "vitest";
import { searchSavedArtists } from "../../src/memory/search";
import type { MemoryFile } from "../../src/memory/types";

const file: MemoryFile = {
  version: 1,
  artistTags: [
    { providerId: "library", artistId: "ada", artistName: "Ada", tags: ["#post_punk"], updatedAt: "t" },
    { providerId: "library", artistId: "bea", artistName: "Bea", tags: ["#jazz"], updatedAt: "t" },
  ],
  groupTags: [],
  trackTags: [],
  artistSources: [
    {
      providerId: "library",
      artistId: "ada",
      artistName: "Ada",
      playlistTags: ["#punk_rock"],
      sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
      updatedAt: "t",
    },
    {
      providerId: "library",
      artistId: "cam",
      artistName: "Cam",
      playlistTags: [],
      sourceTags: [{ tag: "#ambient", weight: 1 }],
      updatedAt: "t",
    },
  ],
};

describe("searchSavedArtists", () => {
  it("lists every artist with playlist or genre records when the search is empty", () => {
    expect(searchSavedArtists(file, "").map((row) => row.artistName)).toEqual(["Ada", "Cam"]);
  });

  it("matches part of an artist name or a playlist or genre tag", () => {
    expect(searchSavedArtists(file, "ad").map((row) => row.artistName)).toEqual(["Ada"]);
    expect(searchSavedArtists(file, "goth")[0]).toEqual({
      artistId: "ada",
      artistName: "Ada",
      playlistTags: ["#punk_rock"],
      sourceTags: ["#gothic_rock"],
    });
  });

  it("lists artists from playlist and genre records and ignores saved tags", () => {
    expect(searchSavedArtists(file, "").map((row) => row.artistName)).toEqual(["Ada", "Cam"]);
    expect(searchSavedArtists(file, "jazz")).toEqual([]);
    expect(searchSavedArtists(file, "post")).toEqual([]);
    expect(searchSavedArtists(file, "punk")[0]).toEqual({
      artistId: "ada",
      artistName: "Ada",
      playlistTags: ["#punk_rock"],
      sourceTags: ["#gothic_rock"],
    });
  });
});
