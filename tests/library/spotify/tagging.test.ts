import { describe, expect, it } from "vitest";
import { spotifyTagging } from "../../../src/library/spotify/tagging";
import type { PlaylistSummary } from "../../../src/library/types";

const summary = (description: string): PlaylistSummary => ({
  id: "p",
  name: "P",
  description,
  trackCount: null,
  canAddTracks: true,
});

describe("spotifyTagging", () => {
  it("keeps the genre names in the title and the tags in the description, privately", () => {
    expect(spotifyTagging.newPlaylist({ name: "Post Punk, Punk", tags: ["#post_punk", "#punk"] })).toEqual({
      name: "Post Punk, Punk",
      description: "Tracks for these genres: #post_punk #punk",
      isPublic: false,
    });
  });

  it("writes none. after the prefix when a new playlist has no tags", () => {
    expect(spotifyTagging.newPlaylist({ name: "My playlist 1", tags: [] })).toEqual({
      name: "My playlist 1",
      description: "Tracks for these genres: none.",
      isPublic: false,
    });
  });

  it("reads back the tags it wrote", () => {
    const created = spotifyTagging.newPlaylist({ name: "Post Punk, Punk", tags: ["#post_punk", "#punk"] });
    expect(spotifyTagging.tagsOf(summary(created.description))).toEqual(["#post_punk", "#punk"]);
  });

  it("reads hashtags that a person typed into a description", () => {
    expect(spotifyTagging.tagsOf(summary("My mix #Post-Punk and #gothic_rock"))).toEqual(["#post_punk", "#gothic_rock"]);
  });

  it("finds no tags when there are none", () => {
    expect(spotifyTagging.tagsOf(summary("just a mix"))).toEqual([]);
  });
});
