import { describe, expect, it } from "vitest";
import type { LibraryItem, PlaylistSummary } from "../../src/library/types";
import { buildPlan, confirmCount, destinationSignature, nothingToWrite } from "../../src/plan/build";

const song = (id: string, name = "Song"): LibraryItem => ({
  id,
  name,
  artists: [{ id: "a", name: "A" }],
  kind: "track",
});

const playlist = (id: string, description: string, canAddTracks = true): PlaylistSummary => ({
  id,
  name: id,
  description,
  trackCount: null,
  canAddTracks,
});

describe("buildPlan", () => {
  it("lists a track once for every matching writable playlist and excludes the source", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk", "#gothic_rock"] } }],
      playlists: [
        playlist("source", "#post_punk"),
        playlist("dark", "#post_punk #gothic_rock"),
        playlist("other", "#post_punk"),
        playlist("followed", "#post_punk", false),
      ],
      trackIdsByPlaylist: new Map([["dark", new Set(["t1"])]]),
    });
    expect(plan.creates).toEqual([]);
    expect(plan.rows[0]?.destinations).toEqual([
      { kind: "existing", playlistId: "dark", name: "dark", alreadyPresent: true },
      { kind: "existing", playlistId: "other", name: "other", alreadyPresent: false },
    ]);
  });

  it("schedules one private playlist when a tag has no destination", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } },
        { item: song("t2"), decision: { status: "ready", tags: ["#post_punk"] } },
      ],
      playlists: [],
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.creates).toEqual([
      { tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false },
    ]);
    expect(plan.rows.every((row) => row.destinations.length === 1)).toBe(true);
  });

  it("keeps an edited create name", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      trackIdsByPlaylist: new Map(),
      createNames: new Map([["#post_punk", "Dark 80s"]]),
    });
    expect(plan.creates[0]?.name).toBe("Dark 80s");
  });

  it("skips episodes and local files", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: { ...song(""), kind: "episode", name: "Ep" }, decision: { status: "skipped", reason: "episode" } },
        { item: { ...song("local"), kind: "local" }, decision: { status: "skipped", reason: "local" } },
      ],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.rows.map((row) => row.state)).toEqual(["skipped", "skipped"]);
    expect(plan.creates).toEqual([]);
  });

  it("disables confirm when every match is already present", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map([["dest", new Set(["t1"])]]),
    });
    expect(nothingToWrite(plan)).toBe(true);
    expect(confirmCount(plan)).toBe(0);
  });

  it("changes signature when the destination set changes", () => {
    const first = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      trackIdsByPlaylist: new Map(),
    });
    const second = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [playlist("dest", "#post_punk")],
      trackIdsByPlaylist: new Map(),
    });
    expect(destinationSignature(first)).not.toBe(destinationSignature(second));
  });
});
