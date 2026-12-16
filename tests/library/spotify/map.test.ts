import { describe, expect, it } from "vitest";
import { chunk, mapItem, mapPlaylist } from "../../../src/library/spotify/map";

describe("spotify payloads", () => {
  it("maps a playlist the user can change", () => {
    expect(
      mapPlaylist(
        {
          id: "p1",
          name: "Post Punk",
          description: "Keep #post-punk",
          tracks: { total: 2 },
          owner: { id: "me" },
          collaborative: false,
        },
        "me",
      ).canAddTracks,
    ).toBe(true);
  });

  it("maps a collaborative playlist the user does not own", () => {
    expect(
      mapPlaylist(
        {
          id: "p2",
          name: "Shared",
          description: null,
          owner: { id: "other" },
          collaborative: true,
        },
        "me",
      ).canAddTracks,
    ).toBe(true);
  });

  it("maps tracks, episodes, and local files", () => {
    expect(
      mapItem({ track: { id: "t1", name: "Song", type: "track", is_local: false, artists: [{ id: "a", name: "A" }] } })
        ?.kind,
    ).toBe("track");
    expect(mapItem({ track: { id: "e1", name: "Talk", type: "episode", is_local: false, artists: [] } })?.kind).toBe(
      "episode",
    );
    expect(mapItem({ track: { id: null, name: "Local", type: "track", is_local: true, artists: [] } })?.kind).toBe(
      "local",
    );
  });

  it("splits adds into batches of 100", () => {
    expect(chunk(Array.from({ length: 101 }, (_, index) => index), 100)).toEqual([
      Array.from({ length: 100 }, (_, index) => index),
      [100],
    ]);
  });
});
