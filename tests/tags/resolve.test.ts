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
  it("asks when only a saved group set is stored", () => {
    const result = resolveItem({
      item: track([
        { id: "b", name: "B" },
        { id: "a", name: "A" },
      ]),
      group: {
        providerId: "library",
        artistIds: ["b"],
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
      savedArtists: [],
      track: null,
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("asks when artists only have saved tags", () => {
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
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("asks when the main artist only has saved tags, even if a guest has different ones", () => {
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
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("asks when the main artist has no tags, and lists the main artist's genre tags", () => {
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
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#hip_hop"], updatedAt: "t" },
      ],
      track: null,
      genreByArtistId: new Map([["a", genre]]),
    });
    expect(result.status).toBe("ask");
    if (result.status !== "ask") return;
    expect(result.suggestions).toHaveLength(9);
    expect(result.suggestions).not.toContain("#hip_hop");
    expect(result.suggestions).toContain("#genre_0");
    expect(result.suggestions).toEqual(expect.arrayContaining(genre.map((entry) => entry.tag)));
  });

  it("asks when the main artist only has a saved record and a guest has none", () => {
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
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("asks when a playlist holds the artist but the genre list does not confirm that tag", () => {
    const result = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: null,
      track: null,
      savedArtists: [],
      genreByArtistId: new Map([["a", [{ tag: "#indie", weight: 2 }]]]),
      playlistTagsByArtistId: new Map([["a", ["#punk_rock"]]]),
    });
    expect(result.status).toBe("ask");
    expect(result.status === "ask" && result.suggestions).toEqual(["#punk_rock", "#indie"]);
  });

  it("uses a playlist tag only when the genre list also has it, even if a saved choice exists", () => {
    const held = new Map([["a", ["#punk_rock", "#jazz"]]]);
    const genres = new Map([["a", [{ tag: "#punk_rock", weight: 4 }, { tag: "#indie", weight: 1 }]]]);
    expect(
      resolveItem({
        item: track([{ id: "a", name: "A" }]),
        group: null,
        track: null,
        savedArtists: [],
        genreByArtistId: genres,
        playlistTagsByArtistId: held,
      }),
    ).toEqual({ status: "ready", tags: ["#punk_rock"], reason: "playlists" });
    const saved = [{ providerId: "library", artistId: "a", artistName: "A", tags: ["#jazz"], updatedAt: "t" }];
    expect(
      resolveItem({
        item: track([{ id: "a", name: "A" }]),
        group: null,
        track: null,
        savedArtists: saved,
        genreByArtistId: genres,
        playlistTagsByArtistId: held,
      }),
    ).toEqual({ status: "ready", tags: ["#punk_rock"], reason: "playlists" });
  });

  it("asks when the main artist has only saved tags and a guest is in a playlist", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      track: null,
      savedArtists: [{ providerId: "library", artistId: "a", artistName: "A", tags: ["#punk_rock"], updatedAt: "t" }],
      genreByArtistId: new Map(),
      playlistTagsByArtistId: new Map([["b", ["#punk_rock"]]]),
    });
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("uses the main artist's confirmed playlist tags when a guest is in a different playlist", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      track: null,
      savedArtists: [],
      genreByArtistId: new Map([["a", [{ tag: "#punk_rock", weight: 3 }]]]),
      playlistTagsByArtistId: new Map([
        ["a", ["#punk_rock"]],
        ["b", ["#jazz"]],
      ]),
    });
    expect(result).toEqual({ status: "ready", tags: ["#punk_rock"], reason: "playlists" });
  });

  it("asks when the main artist is in no playlist, even if a guest is", () => {
    const result = resolveItem({
      item: track([
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ]),
      group: null,
      track: null,
      savedArtists: [],
      genreByArtistId: new Map([["a", [{ tag: "#pop", weight: 5 }]]]),
      playlistTagsByArtistId: new Map([["b", ["#jazz"]]]),
    });
    expect(result.status).toBe("ask");
    expect(result.status === "ask" && result.suggestions).toEqual(["#pop"]);
  });

  it("asks even when a track, group, and artist choice were saved", () => {
    const result = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: { providerId: "library", artistIds: ["a"], tags: ["#rock"], updatedAt: "t" },
      savedArtists: [{ providerId: "library", artistId: "a", artistName: "A", tags: ["#rock"], updatedAt: "t" }],
      track: { providerId: "library", trackId: "t1", tags: ["#ambient"], updatedAt: "t" },
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("drops excluded tags from playlist and genre lists and asks when none remain", () => {
    const kept = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: null,
      savedArtists: [],
      track: null,
      genreByArtistId: new Map([["a", [{ tag: "#post_punk", weight: 2 }]]]),
      playlistTagsByArtistId: new Map([["a", ["#archive", "#post_punk"]]]),
      excluded: ["#archive"],
    });
    expect(kept).toEqual({ status: "ready", tags: ["#post_punk"], reason: "playlists" });

    const asked = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: null,
      savedArtists: [],
      track: null,
      genreByArtistId: new Map([["a", [{ tag: "#archive", weight: 3 }, { tag: "#punk", weight: 1 }]]]),
      playlistTagsByArtistId: new Map([["a", ["#archive"]]]),
      excluded: ["#archive"],
    });
    expect(asked).toEqual({ status: "ask", suggestions: ["#punk"] });
  });

  it("asks when the track has no artists, even if a track choice was saved", () => {
    const result = resolveItem({
      item: track([]),
      group: null,
      savedArtists: [],
      track: { providerId: "library", trackId: "t1", tags: ["#ambient"], updatedAt: "t" },
      genreByArtistId: new Map(),
    });
    expect(result).toEqual({ status: "ask", suggestions: [] });
  });

  it("asks when only saved artist, group, or track tags are stored", () => {
    const artist = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: null,
      savedArtists: [{ providerId: "library", artistId: "a", artistName: "A", tags: ["#post_punk"], updatedAt: "t" }],
      track: null,
      genreByArtistId: new Map([["a", [{ tag: "#darkwave", weight: 2 }]]]),
    });
    expect(artist).toEqual({ status: "ask", suggestions: ["#darkwave"] });

    const group = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: { providerId: "library", artistIds: ["a"], tags: ["#post_punk"], updatedAt: "t" },
      savedArtists: [],
      track: null,
      genreByArtistId: new Map([["a", [{ tag: "#darkwave", weight: 2 }]]]),
    });
    expect(group).toEqual({ status: "ask", suggestions: ["#darkwave"] });

    const chosen = resolveItem({
      item: track([{ id: "a", name: "A" }]),
      group: null,
      savedArtists: [],
      track: { providerId: "library", trackId: "t1", tags: ["#ambient"], updatedAt: "t" },
      genreByArtistId: new Map([["a", [{ tag: "#darkwave", weight: 2 }]]]),
    });
    expect(chosen).toEqual({ status: "ask", suggestions: ["#darkwave"] });
  });
});

describe("recordsForChoice", () => {
  it("saves the main artist and leaves a guest unsaved", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [
        { id: "singer", name: "Singer" },
        { id: "rapper", name: "Rapper" },
      ],
      existingArtistIds: new Set(),
      tags: ["#hip_hop", "#post_punk"],
      now: "2026-12-16T00:00:00.000Z",
    });
    expect(saved.group).toMatchObject({
      artistIds: ["singer"],
      tags: ["#hip_hop", "#post_punk"],
    });
    expect(saved.artists).toEqual([
      {
        providerId: "library",
        artistId: "singer",
        artistName: "Singer",
        tags: ["#hip_hop", "#post_punk"],
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
    ]);
    expect(saved.track).toBeNull();
  });

  it("saves only a track record when the choice is for that track alone", () => {
    const saved = recordsForChoice({
      providerId: "library",
      trackId: "t1",
      artists: [{ id: "a", name: "A" }],
      existingArtistIds: new Set(),
      tags: ["#ambient"],
      now: "2026-12-16T00:00:00.000Z",
      scope: "track",
    });
    expect(saved.group).toBeNull();
    expect(saved.artists).toEqual([]);
    expect(saved.track).toMatchObject({ trackId: "t1", tags: ["#ambient"] });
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
