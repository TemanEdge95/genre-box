import { describe, expect, it } from "vitest";
import { mapTopTags } from "../../src/genres/lastfm/map";

describe("mapTopTags", () => {
  it("drops non-genre tags and merges names that canonicalize together", () => {
    const suggestions = mapTopTags({
      toptags: {
        tag: [
          { name: "seen live", count: 100 },
          { name: "post-punk", count: 40 },
          { name: "Post Punk", count: 15 },
          { name: "spotify", count: 20 },
        ],
      },
    });
    expect(suggestions).toEqual([{ tag: "#post_punk", weight: 55 }]);
  });

  it("returns nothing for an error payload", () => {
    expect(mapTopTags({ error: 6, message: "missing" })).toEqual([]);
  });
});
