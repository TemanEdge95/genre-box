import { describe, expect, it } from "vitest";
import { chunk, mapItem, mapPlaylist } from "../../../src/library/spotify/map";

describe("spotify payloads", () => {
  it("keeps the release and the length of a track, when given", () => {
    const track = { id: "t1", name: "Song", type: "track", artists: [{ id: "a", name: "A" }] };
    expect(mapItem({ item: { ...track, album: { name: "The Single" }, duration_ms: 215000 } })).toMatchObject({
      album: "The Single",
      durationMs: 215000,
    });
    const bare = mapItem({ item: track });
    expect(bare).not.toHaveProperty("album");
    expect(bare).not.toHaveProperty("durationMs");
  });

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
    expect(
      mapPlaylist(
        { id: "p1", name: "Post Punk", description: "", items: { total: 5 }, owner: { id: "me" } },
        "me",
      ),
    ).toMatchObject({ trackCount: 5, owned: true });
  });

  it("keeps a cover, preferring the smallest one that is still sharp", () => {
    const base = { id: "p1", name: "A", description: "", owner: { id: "me" } };
    const images = [
      { url: "https://images.example/big", width: 640 },
      { url: "https://images.example/mid", width: 300 },
      { url: "https://images.example/tiny", width: 60 },
    ];
    expect(mapPlaylist({ ...base, images }, "me").imageUrl).toBe("https://images.example/mid");
    expect(mapPlaylist({ ...base, images: [{ url: "https://images.example/only", width: 640 }] }, "me").imageUrl).toBe(
      "https://images.example/only",
    );
    expect("imageUrl" in mapPlaylist(base, "me")).toBe(false);
  });

  it("carries the snapshot id as the revision when there is one", () => {
    const base = { id: "p1", name: "A", description: "", owner: { id: "me" } };
    expect(mapPlaylist({ ...base, snapshot_id: "abc" }, "me").revision).toBe("abc");
    expect("revision" in mapPlaylist(base, "me")).toBe(false);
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
      ).owned,
    ).toBe(false);
    expect(
      mapPlaylist(
        {
          id: "p3",
          name: "Followed",
          description: "#post_punk",
          owner: { id: "other" },
          collaborative: false,
        },
        "me",
      ).owned,
    ).toBe(false);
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
    expect(
      mapItem({
        item: {
          id: "t2",
          name: "Newer",
          type: "track",
          track: true,
          is_local: false,
          artists: [{ id: "a", name: "A" }],
        },
      })?.id,
    ).toBe("t2");
  });

  it("splits adds into batches of 100", () => {
    expect(chunk(Array.from({ length: 101 }, (_, index) => index), 100)).toEqual([
      Array.from({ length: 100 }, (_, index) => index),
      [100],
    ]);
  });
});
