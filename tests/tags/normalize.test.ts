import { describe, expect, it } from "vitest";
import { normalizeTag, parseDescriptionTags, playlistNameFromTag } from "../../src/tags/normalize";

describe("normalizeTag", () => {
  it("canonicalizes equivalent genre text", () => {
    expect(normalizeTag("post punk")).toBe("#post_punk");
    expect(normalizeTag("Post-Punk")).toBe("#post_punk");
    expect(normalizeTag("post_punk")).toBe("#post_punk");
    expect(normalizeTag("#post-punk")).toBe("#post_punk");
  });

  it("rejects empty tags", () => {
    expect(normalizeTag("   ")).toBeNull();
    expect(normalizeTag("---")).toBeNull();
  });
});

describe("parseDescriptionTags", () => {
  it("reads several hashtags and ignores surrounding text", () => {
    expect(parseDescriptionTags("Listen to #Post-Punk and #gothic_rock today")).toEqual([
      "#post_punk",
      "#gothic_rock",
    ]);
  });

  it("ends a hashtag at a space", () => {
    expect(parseDescriptionTags("#post punk")).toEqual(["#post"]);
  });
});

describe("playlistNameFromTag", () => {
  it("titles the tag", () => {
    expect(playlistNameFromTag("#post_punk")).toBe("Post Punk");
  });
});
