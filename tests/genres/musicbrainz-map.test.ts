import { describe, expect, it } from "vitest";
import { mapGenres } from "../../src/genres/musicbrainz/map";

describe("mapGenres", () => {
  it("normalizes genre names and merges the same tag", () => {
    expect(
      mapGenres({
        genres: [
          { name: "post-punk", count: 4 },
          { name: "Post Punk", count: 2 },
          { name: "rock", count: 1 },
        ],
      }),
    ).toEqual([
      { tag: "#post_punk", weight: 6 },
      { tag: "#rock", weight: 1 },
    ]);
  });

  it("returns nothing for a payload without genres", () => {
    expect(mapGenres({})).toEqual([]);
  });
});
