import { describe, expect, it, vi } from "vitest";
import type { LibraryProvider } from "../../src/library/types";
import { confirmAndApply } from "../../src/plan/apply";
import type { Plan } from "../../src/plan/build";

function provider(playlists: Awaited<ReturnType<LibraryProvider["listPlaylists"]>>) {
  const createPlaylist = vi.fn(async (input: { name: string; description: string; isPublic: boolean }) => ({
    id: `created-${input.description}`,
    name: input.name,
    description: input.description,
    trackCount: 0,
    canAddTracks: true,
  }));
  const addTracks = vi.fn(async () => {});
  return {
    createPlaylist,
    addTracks,
    provider: {
      id: "library",
      label: "Library",
      async getAccount() {
        return null;
      },
      async connect() {},
      async disconnect() {},
      listPlaylists: async () => playlists,
      async getItems() {
        return [];
      },
      createPlaylist,
      addTracks,
    } satisfies LibraryProvider,
  };
}

const plan: Plan = {
  sourcePlaylistId: "source",
  creates: [{ tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false }],
  rows: [
    {
      key: "t1",
      item: { id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "A" }] },
      state: "ready",
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [{ kind: "create", tag: "#post_punk", name: "Post Punk" }],
    },
  ],
};

describe("confirmAndApply", () => {
  it("returns to the plan without writes when destinations changed", async () => {
    const library = provider([
      { id: "dest", name: "Dest", description: "#post_punk", trackCount: 1, canAddTracks: true },
    ]);
    const result = await confirmAndApply({ provider: library.provider, plan });
    expect(result.status).toBe("stale");
    expect(library.createPlaylist).not.toHaveBeenCalled();
    expect(library.addTracks).not.toHaveBeenCalled();
  });

  it("creates a private playlist and never writes the source", async () => {
    const library = provider([]);
    const result = await confirmAndApply({ provider: library.provider, plan });
    expect(result.status).toBe("applied");
    expect(library.createPlaylist).toHaveBeenCalledWith({
      name: "Post Punk",
      description: "#post_punk",
      isPublic: false,
    });
    expect(library.addTracks).toHaveBeenCalledWith("created-#post_punk", ["t1"]);
    expect(library.addTracks).not.toHaveBeenCalledWith("source", expect.anything());
  });

  it("continues other tags when one create fails", async () => {
    const failing: Plan = {
      sourcePlaylistId: "source",
      creates: [
        { tag: "#post_punk", name: "Post Punk", description: "#post_punk", isPublic: false },
        { tag: "#hip_hop", name: "Hip Hop", description: "#hip_hop", isPublic: false },
      ],
      rows: [
        {
          key: "t1",
          item: { id: "t1", name: "Song", kind: "track", artists: [] },
          state: "ready",
          tags: ["#post_punk", "#hip_hop"],
          suggestions: [],
          destinations: [
            { kind: "create", tag: "#post_punk", name: "Post Punk" },
            { kind: "create", tag: "#hip_hop", name: "Hip Hop" },
          ],
        },
      ],
    };
    const library = provider([]);
    library.createPlaylist.mockImplementation(async (input: { description: string; name: string; isPublic: boolean }) => {
      if (input.description === "#hip_hop") throw new Error("nope");
      return { id: "created-post", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
    });
    const result = await confirmAndApply({ provider: library.provider, plan: failing });
    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.result.failed.map((failure) => failure.tag)).toEqual(["#hip_hop"]);
    expect(library.addTracks).toHaveBeenCalledWith("created-post", ["t1"]);
  });
});
