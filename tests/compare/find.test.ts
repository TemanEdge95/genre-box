import { describe, expect, it } from "vitest";
import { findDuplicates, findMoveArtists, playlistsToCompare } from "../../src/compare/find";
import type { LibraryItem, PlaylistSummary } from "../../src/library/types";
import { testTagging } from "../support/tagging";

function playlist(id: string, name: string, extra: Partial<PlaylistSummary> = {}): PlaylistSummary {
  return { id, name, description: "", trackCount: 1, canAddTracks: true, ...extra };
}

function track(id: string, name: string, artists: Array<{ id: string; name: string }>): LibraryItem {
  return { id, name, kind: "track", artists };
}

describe("playlistsToCompare", () => {
  it("keeps tagged editable playlists and drops untagged, read-only, and excluded ones", () => {
    const playlists = [
      playlist("a", "Post Punk", { description: "#post_punk" }),
      playlist("b", "Archive", { description: "#archive #post_punk" }),
      playlist("c", "Liked", { description: "#post_punk", canAddTracks: false }),
      playlist("d", "Friday Mix"),
      playlist("e", "Shared", { description: "#post_punk", owned: false }),
    ];
    expect(playlistsToCompare(playlists, testTagging.tagsOf, ["#archive"]).map((item) => item.id)).toEqual(["a"]);
  });
});

describe("findDuplicates", () => {
  const post = playlist("post", "Post Punk");
  const rock = playlist("rock", "Rock");
  const only = playlist("only", "Only");

  it("groups an artist who is in two playlists, with the tracks from each", () => {
    const groups = findDuplicates([post, rock, only], new Map([
      ["post", [track("t1", "Song", [{ id: "ada", name: "Ada" }])]],
      ["rock", [track("t3", "Live", [{ id: "ada", name: "Ada" }])]],
      ["only", [track("t4", "Solo", [{ id: "bea", name: "Bea" }])]],
    ]));
    expect(groups).toEqual([
      {
        artistId: "ada",
        artistName: "Ada",
        sides: [
          { playlistId: "post", playlistName: "Post Punk", tracks: [{ id: "t1", name: "Song" }] },
          { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t3", name: "Live" }] },
        ],
      },
    ]);
  });

  it("counts a track for the main artist only and ignores episodes, local files, and a repeated row", () => {
    const groups = findDuplicates([post, rock], new Map([
      ["post", [
        track("t1", "Song", [{ id: "ada", name: "Ada" }, { id: "bea", name: "Bea" }]),
        track("t1", "Song", [{ id: "ada", name: "Ada" }, { id: "bea", name: "Bea" }]),
        { id: "ep", name: "Talk", kind: "episode", artists: [{ id: "ada", name: "Ada" }] },
        { id: "local", name: "Demo", kind: "local", artists: [{ id: "ada", name: "Ada" }] },
      ]],
      ["rock", [
        track("t1", "Song", [{ id: "ada", name: "Ada" }, { id: "bea", name: "Bea" }]),
        track("t2", "Guest Spot", [{ id: "bea", name: "Bea" }]),
      ]],
    ]));
    expect(groups.map((group) => group.artistId)).toEqual(["ada"]);
    expect(groups[0]?.sides[0]?.tracks).toEqual([{ id: "t1", name: "Song" }]);
  });
});

describe("findMoveArtists", () => {
  it("keeps every main artist, including one who is already in only one playlist", () => {
    const post = playlist("post", "Post Punk");
    const rock = playlist("rock", "Rock");
    const groups = findMoveArtists([post, rock], new Map([
      ["post", [track("t1", "Song", [{ id: "ada", name: "Ada" }])]],
      ["rock", [track("t4", "Solo", [{ id: "bea", name: "Bea" }])]],
    ]));
    expect(groups.map((group) => group.artistId)).toEqual(["ada", "bea"]);
    expect(groups[1]?.sides).toEqual([
      { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t4", name: "Solo" }], tags: [] },
    ]);
  });

  it("keeps each playlist's genre tags with the artist", () => {
    const post = playlist("post", "New Wave", { description: "#new_wave" });
    const rock = playlist("rock", "Synth-pop", { description: "#synth_pop" });
    const groups = findMoveArtists(
      [post, rock],
      new Map([
        ["post", [track("t1", "Song", [{ id: "ada", name: "Depeche Mode" }])]],
        ["rock", [track("t2", "Live", [{ id: "ada", name: "Depeche Mode" }])]],
      ]),
      testTagging.tagsOf,
    );
    expect(groups[0]?.sides.map((side) => ({ name: side.playlistName, tags: side.tags }))).toEqual([
      { name: "New Wave", tags: ["#new_wave"] },
      { name: "Synth-pop", tags: ["#synth_pop"] },
    ]);
  });
});
