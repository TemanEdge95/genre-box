import { describe, expect, it } from "vitest";
import { userPlaylists } from "../../src/library/userPlaylists";
import type { PlaylistSummary } from "../../src/library/types";

const playlist = (extra: Partial<PlaylistSummary> & Pick<PlaylistSummary, "id" | "name">): PlaylistSummary => ({
  description: "",
  trackCount: 1,
  canAddTracks: true,
  owned: true,
  ...extra,
});

describe("user playlists", () => {
  it("keeps playlists the user made and Liked Songs", () => {
    const kept = userPlaylists([
      playlist({ id: "saved-tracks", name: "Liked Songs", canAddTracks: false, owned: true }),
      playlist({ id: "mine", name: "Mine" }),
      playlist({ id: "followed", name: "Followed", canAddTracks: false, owned: false }),
      playlist({ id: "shared", name: "Shared", canAddTracks: true, owned: false }),
    ]);
    expect(kept.map((item) => item.id)).toEqual(["saved-tracks", "mine"]);
  });

  it("drops a followed playlist from an older cache that has no owned flag", () => {
    const kept = userPlaylists([
      { id: "saved-tracks", name: "Liked Songs", description: "", trackCount: 1, canAddTracks: false },
      { id: "mine", name: "Mine", description: "", trackCount: 1, canAddTracks: true },
      { id: "followed", name: "Followed", description: "#post_punk", trackCount: 1, canAddTracks: false },
    ]);
    expect(kept.map((item) => item.id)).toEqual(["saved-tracks", "mine"]);
  });
});
