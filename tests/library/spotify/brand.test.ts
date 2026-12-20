import { describe, expect, it } from "vitest";
import { spotifyBrand } from "../../../src/library/spotify/brand";

describe("spotifyBrand", () => {
  it("links to the matching page for a track and a playlist", () => {
    expect(spotifyBrand.urlFor("track", "abc123")).toBe("https://open.spotify.com/track/abc123");
    expect(spotifyBrand.urlFor("playlist", "xyz")).toBe("https://open.spotify.com/playlist/xyz");
  });

  it("carries its name and an icon to draw", () => {
    expect(spotifyBrand.name).toBe("Spotify");
    expect(spotifyBrand.iconPath.startsWith("M")).toBe(true);
  });
});
