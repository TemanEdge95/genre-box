import { describe, expect, it } from "vitest";
import type { LibraryItem } from "../../src/library/types";
import { recordsForChoice, resolveItem } from "../../src/tags/resolve";

const track = (artists: { id: string; name: string }[]): LibraryItem => ({
  id: "t1",
  name: "Song",
  artists,
  kind: "track",
});

describe("resolveItem", () => {
  it("uses the saved group set", () => {
    const result = resolveItem({
      item: track([
        { id: "b", name: "B" },
        { id: "a", name: "A" },
      ]),
      group: {
        providerId: "library",
        artistIds: ["a", "b"],
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
      savedArtists: [],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({
      status: "ready",
      tags: ["#hip_hop", "#post_punk"],
      reason: "group",
    });
  });

  it("uses equal artist sets", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ready", tags: ["#post_punk"], reason: "artists" });
  });

  it("asks when artist sets differ and lists every saved tag plus at most 8 genre tags", () => {
    const genre = Array.from({ length: 9 }, (_, index) => ({
      tag: `#genre_${index}`,
      weight: index,
    }));
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#hip_hop"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map([["a", genre]]),
    });
    expect(result.status).toBe("ask");
    if (result.status !== "ask") return;
    expect(result.suggestions.slice(0, 2)).toEqual(["#hip_hop", "#post_punk"]);
    expect(result.suggestions).toHaveLength(10);
    expect(result.suggestions).not.toContain("#genre_0");
  });

  it("asks when any artist has no record", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      savedArtists: [
        { providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: ["#post_punk"] });
  });

  it("uses a track record when the track has no artists", () => {
    const result = resolveItem({
      item: track([]),
      group: null,
      savedArtists: [],
      track: { providerId: "library", trackId: "t1", tags: ["#ambient"], updatedAt: "t" },
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ready", tags: ["#ambient"], reason: "track" });
  });
});

describe("recordsForChoice", () => {
  it("saves the group and only artists who had no record", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [
        { id: "singer", name: "Singer" },
        { id: "rapper", name: "Rapper" },
      ],
      existingArtistIds: new Set(["singer"]),
      tags: ["#hip_hop", "#post_punk"],
      now: "2026-12-16T00:00:00.000Z",
    });
    expect(saved.group).toMatchObject({
      artistIds: ["rapper", "singer"],
      tags: ["#hip_hop", "#post_punk"],
    });
    expect(saved.artists).toEqual([
      {
        providerId: "library",
        artistId: "rapper",
        artistName: "Rapper",
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
    ]);
    expect(saved.track).toBeNull();
  });

  it("saves a track record when there are no artists", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [],
      existingArtistIds: new Set(),
      tags: ["#ambient"],
      now: "2026-12-16T00:00:00.000Z",
    });
    expect(saved.group).toBeNull();
    expect(saved.artists).toEqual([]);
    expect(saved.track).toMatchObject({ trackId: "t1", tags: ["#ambient"] });
  });
});
