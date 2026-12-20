import { describe, expect, it, vi } from "vitest";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../../src/library/types";
import { applyPlan } from "../../src/plan/apply";
import { buildPlan } from "../../src/plan/build";
import { fingerprint, isPresent, presenceMarks, tagsByArtist } from "../../src/plan/presence";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

const track = (id: string, extra: Partial<LibraryItem> = {}): LibraryItem => ({
  id,
  name: "Disorder",
  artists: [{ id: "jd", name: "Joy Division" }],
  kind: "track",
  album: "Disorder",
  durationMs: 215_000,
  ...extra,
});

const playlist = (id: string, description: string): PlaylistSummary => ({
  id,
  name: id,
  description,
  trackCount: null,
  canAddTracks: true,
});

describe("fingerprint", () => {
  it("is the same for the same release however the names are spelled", () => {
    const loud = track("a", { name: "DISORDER!", album: "Disorder", artists: [{ id: "x", name: "joy  division" }] });
    expect(fingerprint(loud)).toBe(fingerprint(track("b")));
  });

  it("ignores the order of the artists and the milliseconds of the length", () => {
    const left = track("a", { artists: [{ id: "1", name: "A" }, { id: "2", name: "B" }], durationMs: 200_300 });
    const right = track("b", { artists: [{ id: "2", name: "B" }, { id: "1", name: "A" }], durationMs: 200_100 });
    expect(fingerprint(left)).toBe(fingerprint(right));
  });

  it("tells a single from the album that holds the same song", () => {
    expect(fingerprint(track("a", { album: "Disorder" }))).not.toBe(fingerprint(track("b", { album: "Unknown Pleasures" })));
  });

  it("tells apart another title, another artist, or another length", () => {
    const base = fingerprint(track("a"));
    expect(fingerprint(track("b", { name: "Shadowplay" }))).not.toBe(base);
    expect(fingerprint(track("c", { artists: [{ id: "x", name: "Someone Else" }] }))).not.toBe(base);
    expect(fingerprint(track("d", { durationMs: 260_000 }))).not.toBe(base);
  });

  it("is absent when the release is unknown, or the item is not a track", () => {
    expect(fingerprint(track("a", { album: undefined }))).toBeNull();
    expect(fingerprint(track("b", { kind: "episode" }))).toBeNull();
    expect(fingerprint(track("c", { artists: [] }))).toBeNull();
  });
});

describe("presenceMarks", () => {
  it("remembers the main artist of a collaboration and leaves the guest out", () => {
    const collaboration = track("held", {
      artists: [
        { id: "jd", name: "Joy Division" },
        { id: "guest", name: "Guest" },
      ],
    });
    const marks = presenceMarks([collaboration]);
    expect(marks.has("artist:jd")).toBe(true);
    expect(marks.has("artist:guest")).toBe(false);
    expect(tagsByArtist({
      playlists: [playlist("dest", "#post_punk")],
      marks: new Map([["dest", marks]]),
      tagsOf: testTagging.tagsOf,
    }).get("guest")).toBeUndefined();
  });
});

describe("isPresent", () => {
  it("finds a track by its id or by the metadata of another id", () => {
    const marks = presenceMarks([track("held")]);
    expect(isPresent(marks, track("held", { album: undefined }))).toBe(true);
    expect(isPresent(marks, track("other"))).toBe(true);
    expect(isPresent(marks, track("single-vs-album", { album: "Unknown Pleasures" }))).toBe(false);
    expect(isPresent(undefined, track("held"))).toBe(false);
  });
});

describe("a track whose metadata is already in the destination", () => {
  it("is shown as already there, while the same song on another release is still added", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: track("copy"), decision: { status: "ready", tags: ["#post_punk"] } },
        { item: track("album-version", { album: "Unknown Pleasures" }), decision: { status: "ready", tags: ["#post_punk"] } },
      ],
      playlists: [playlist("dest", "#post_punk")],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map([["dest", presenceMarks([track("held")])]]),
    });
    expect(plan.rows.map((row) => row.destinations)).toEqual([
      [{ kind: "existing", playlistId: "dest", name: "dest", alreadyPresent: true }],
      [{ kind: "existing", playlistId: "dest", name: "dest", alreadyPresent: false }],
    ]);
  });

  it("is added once when two rows of the plan carry the same metadata", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: track("first"), decision: { status: "ready", tags: ["#post_punk"] } },
        { item: track("second"), decision: { status: "ready", tags: ["#post_punk"] } },
      ],
      playlists: [playlist("dest", "#post_punk")],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map([["dest", presenceMarks([])]]),
    });
    expect(plan.rows.map((row) => (row.destinations[0] as { alreadyPresent: boolean }).alreadyPresent)).toEqual([false, true]);
  });
});

describe("applyPlan with the same metadata under two ids", () => {
  it("adds only one of them to a new playlist, and counts the other as already there", async () => {
    const createPlaylist = vi.fn(async () => ({ id: "new", name: "Post Punk", description: "", trackCount: 0, canAddTracks: true }));
    const addTracks = vi.fn(async () => {});
    const provider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      createPlaylist,
      addTracks,
      async getItems() {
        return [];
      },
    } as unknown as LibraryProvider;
    const create = { kind: "create" as const, key: "#post_punk", tags: ["#post_punk"], name: "Post Punk" };
    const row = (item: LibraryItem) => ({
      key: item.id,
      item,
      state: "ready" as const,
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [create],
    });
    const result = await applyPlan(provider, {
      sourcePlaylistId: "source",
      creates: [{ key: "#post_punk", tags: ["#post_punk"], name: "Post Punk" }],
      rows: [row(track("first")), row(track("second")), row(track("album-version", { album: "Unknown Pleasures" }))],
    });
    expect(addTracks).toHaveBeenCalledWith("new", ["first", "album-version"]);
    expect(result.alreadyPresent).toEqual([{ playlistId: "new", trackIds: ["second"] }]);
  });

  it("does not add a track the target playlist already holds, even when the plan says it is new", async () => {
    const held = track("held");
    const fresh = track("fresh", { name: "Shadowplay", album: "Unknown Pleasures" });
    const addTracks = vi.fn(async () => {});
    const provider = {
      id: "library",
      label: "Library",
      tagging: testTagging,
      brand: testBrand,
      async getItems() {
        return [held];
      },
      addTracks,
    } as unknown as LibraryProvider;
    const destination = { kind: "existing" as const, playlistId: "dest", name: "Dest", alreadyPresent: false };
    const row = (item: LibraryItem) => ({
      key: item.id,
      item,
      state: "ready" as const,
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [destination],
    });
    const result = await applyPlan(provider, {
      sourcePlaylistId: "source",
      creates: [],
      rows: [row(held), row(fresh)],
    });
    expect(addTracks).toHaveBeenCalledWith("dest", ["fresh"]);
    expect(result.alreadyPresent).toEqual([{ playlistId: "dest", trackIds: ["held"] }]);
  });
});
