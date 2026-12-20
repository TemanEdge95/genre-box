import { describe, expect, it } from "vitest";
import type { LibraryItem, PlaylistSummary } from "../../src/library/types";
import { artistGroupKey, buildPlan, confirmCount, destinationCandidates, destinationSignature, nothingToWrite } from "../../src/plan/build";
import { testTagging } from "../support/tagging";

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

describe("artistGroupKey", () => {
  it("groups a collaboration with the other tracks of the main artist", () => {
    const solo = song("t1");
    const collaboration: LibraryItem = {
      ...song("t2"),
      artists: [
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ],
    };
    const guestLead: LibraryItem = {
      ...song("t3"),
      artists: [
        { id: "b", name: "B" },
        { id: "a", name: "A" },
      ],
    };
    expect(artistGroupKey(solo)).toBe(artistGroupKey(collaboration));
    expect(artistGroupKey(guestLead)).not.toBe(artistGroupKey(solo));
  });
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
      tagsOf: testTagging.tagsOf,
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
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.creates).toEqual([
      {
        key: "#post_punk",
        tags: ["#post_punk"],
        name: "Post Punk",
      },
    ]);
    expect(plan.rows.every((row) => row.destinations.length === 1)).toBe(true);
  });

  it("names one shared playlist after all the new tags of a track, separated by a comma", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk", "#punk"] } }],
      playlists: [],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.creates).toEqual([
      {
        key: "#post_punk #punk",
        tags: ["#post_punk", "#punk"],
        name: "Post Punk, Punk",
      },
    ]);
    expect(plan.rows[0]?.destinations).toEqual([
      { kind: "create", key: "#post_punk #punk", tags: ["#post_punk", "#punk"], name: "Post Punk, Punk" },
    ]);
  });

  it("only creates new playlists for the tags that nothing covers yet", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [
        { item: song("t1"), decision: { status: "ready", tags: ["#post_punk", "#punk"] } },
        { item: song("t2"), decision: { status: "ready", tags: ["#punk", "#hardcore"] } },
        { item: song("t3"), decision: { status: "ready", tags: ["#post_punk", "#jazz"] } },
      ],
      playlists: [playlist("jazz", "#jazz")],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
    });
    expect(plan.creates.map((create) => create.name)).toEqual(["Post Punk, Punk", "Hardcore"]);
    expect(plan.rows[1]?.destinations.map((destination) => destination.kind === "create" && destination.name)).toEqual([
      "Post Punk, Punk",
      "Hardcore",
    ]);
    expect(plan.rows[2]?.destinations).toEqual([
      { kind: "create", key: "#post_punk #punk", tags: ["#post_punk", "#punk"], name: "Post Punk, Punk" },
      { kind: "existing", playlistId: "jazz", name: "jazz", alreadyPresent: false },
    ]);
  });

  it("keeps an edited create name", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
      createNames: new Map([["#post_punk", "Dark 80s"]]), // keyed by the sorted tags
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
      tagsOf: testTagging.tagsOf,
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
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map([["dest", new Set(["t1"])]]),
    });
    expect(nothingToWrite(plan)).toBe(true);
    expect(confirmCount(plan)).toBe(0);
  });

  it("leaves out a playlist whose description has an excluded tag", () => {
    const playlists = [
      playlist("keep", "#post_punk"),
      playlist("archive", "#archive #post_punk"),
      { ...playlist("shared", "#post_punk"), owned: false },
    ];
    expect(destinationCandidates(playlists, "source", testTagging.tagsOf, ["#archive"]).map((item) => item.id)).toEqual(["keep"]);
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists,
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
      excluded: ["#archive"],
    });
    expect(plan.rows[0]?.destinations).toEqual([
      { kind: "existing", playlistId: "keep", name: "keep", alreadyPresent: false },
    ]);
  });

  it("does not create a playlist for an excluded tag", () => {
    const plan = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#archive", "#post_punk"] } }],
      playlists: [],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
      excluded: ["#archive"],
    });
    expect(plan.creates).toEqual([{ key: "#post_punk", tags: ["#post_punk"], name: "Post Punk" }]);
    expect(plan.rows[0]?.tags).toEqual(["#post_punk"]);
  });

  it("changes signature when the destination set changes", () => {
    const first = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
    });
    const second = buildPlan({
      sourcePlaylistId: "source",
      entries: [{ item: song("t1"), decision: { status: "ready", tags: ["#post_punk"] } }],
      playlists: [playlist("dest", "#post_punk")],
      tagsOf: testTagging.tagsOf,
      trackIdsByPlaylist: new Map(),
    });
    expect(destinationSignature(first)).not.toBe(destinationSignature(second));
  });
});
