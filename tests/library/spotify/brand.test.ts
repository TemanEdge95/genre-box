import { describe, expect, it } from "vitest";
import { spotifyBrand } from "../../../src/library/spotify/brand";

describe("spotifyBrand", () => {
  it("opens a track, playlist, and artist in the library app", () => {
    expect(spotifyBrand.urlFor("track", "abc123")).toBe("spotify:track:abc123");
    expect(spotifyBrand.urlFor("playlist", "xyz")).toBe("spotify:playlist:xyz");
    expect(spotifyBrand.urlFor("artist", "ada")).toBe("spotify:artist:ada");
    expect(spotifyBrand.urlFor("playlist", "saved-tracks")).toBe("spotify:collection:tracks");
    expect(spotifyBrand.urlFor("album", "lp1")).toBe("spotify:album:lp1");
    expect(spotifyBrand.urlFor("episode", "ep1")).toBe("spotify:episode:ep1");
  });

  it("opens library pages in the library app, without a browser tab", () => {
    expect(spotifyBrand.linkFor("track", "abc123")).toEqual({ href: "spotify:track:abc123" });
    expect(spotifyBrand.linkFor("artist", "ada")).toEqual({ href: "spotify:artist:ada" });
  });

  it("carries its name and an icon to draw", () => {
    expect(spotifyBrand.name).toBe("Spotify");
    expect(spotifyBrand.iconPath.startsWith("M")).toBe(true);
  });
});
