import { describe, expect, it, vi } from "vitest";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";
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
      tagging: testTagging,
      brand: testBrand,
      async getAccount() {
        return null;
      },
      async checkQuota() {},
      async connect() {},
      async disconnect() {},
      listPlaylists: async () => playlists,
      async getItems() {
        return [];
      },
      createPlaylist,
      addTracks,
      async removeTracks() {},
    } satisfies LibraryProvider,
  };
}

const plan: Plan = {
  sourcePlaylistId: "source",
  creates: [
    {
      key: "#post_punk",
      tags: ["#post_punk"],
      name: "Post Punk",
    },
  ],
  rows: [
    {
      key: "t1",
      item: { id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "A" }] },
      state: "ready",
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [{ kind: "create", key: "#post_punk", tags: ["#post_punk"], name: "Post Punk" }],
    },
  ],
};

describe("confirmAndApply", () => {
  it("writes the plan even when a matching playlist appeared, and does not read destinations again", async () => {
    const library = provider([
      { id: "dest", name: "Dest", description: "#post_punk", trackCount: 1, canAddTracks: true },
    ]);
    const listPlaylists = vi.spyOn(library.provider, "listPlaylists");
    const result = await confirmAndApply({ provider: library.provider, plan });
    expect(result.status).toBe("applied");
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(library.createPlaylist).toHaveBeenCalled();
    expect(library.addTracks).toHaveBeenCalled();
  });

  it("adds tracks to the planned playlist without listing playlists again", async () => {
    const dest = { id: "dest", name: "Dest", description: "#post_punk", trackCount: 1, canAddTracks: true, revision: "r1" };
    const library = provider([dest]);
    const listPlaylists = vi.spyOn(library.provider, "listPlaylists");
    const getItems = vi.spyOn(library.provider, "getItems");
    const destPlan: Plan = {
      ...plan,
      creates: [],
      rows: [
        {
          ...plan.rows[0]!,
          destinations: [
            { kind: "existing", playlistId: "dest", name: "Dest", alreadyPresent: false } as Plan["rows"][number]["destinations"][number],
          ],
        },
      ],
    };
    const result = await confirmAndApply({
      provider: library.provider,
      plan: destPlan,
    });
    expect(result.status).toBe("applied");
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).toHaveBeenCalledTimes(1);
    expect(library.addTracks).toHaveBeenCalledWith("dest", ["t1"]);
  });

  it("creates a private playlist and never writes the source", async () => {
    const library = provider([]);
    const progress: string[] = [];
    const result = await confirmAndApply({
      provider: library.provider,
      plan,
      onProgress: (message) => progress.push(message),
    });
    expect(progress).toContain("Creating playlists, 1 of 1: Post Punk.");
    expect(result.status).toBe("applied");
    expect(library.createPlaylist).toHaveBeenCalledWith({
      name: "Post Punk",
      description: "tags: #post_punk",
      isPublic: false,
    });
    expect(library.addTracks).toHaveBeenCalledWith("created-tags: #post_punk", ["t1"]);
    expect(library.addTracks).not.toHaveBeenCalledWith("source", expect.anything());
  });

  it("does not write when the work is already stopped", async () => {
    const library = provider([]);
    await expect(confirmAndApply({ provider: library.provider, plan, signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(library.createPlaylist).not.toHaveBeenCalled();
  });

  it("continues other playlists when one create fails", async () => {
    const song = (id: string) => ({ id, name: "Song", kind: "track" as const, artists: [] });
    const failing: Plan = {
      sourcePlaylistId: "source",
      creates: [
        {
          key: "#post_punk",
          tags: ["#post_punk"],
          name: "Post Punk",
        },
        {
          key: "#hip_hop",
          tags: ["#hip_hop"],
          name: "Hip Hop",
        },
      ],
      rows: [
        {
          key: "t1",
          item: song("t1"),
          state: "ready",
          tags: ["#post_punk"],
          suggestions: [],
          destinations: [{ kind: "create", key: "#post_punk", tags: ["#post_punk"], name: "Post Punk" }],
        },
        {
          key: "t2",
          item: song("t2"),
          state: "ready",
          tags: ["#hip_hop"],
          suggestions: [],
          destinations: [{ kind: "create", key: "#hip_hop", tags: ["#hip_hop"], name: "Hip Hop" }],
        },
      ],
    };
    const library = provider([]);
    library.createPlaylist.mockImplementation(async (input: { description: string; name: string; isPublic: boolean }) => {
      if (input.description.endsWith("#hip_hop")) throw new Error("nope");
      return { id: "created-post", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
    });
    const result = await confirmAndApply({ provider: library.provider, plan: failing });
    expect(result.status).toBe("applied");
    if (result.status !== "applied") return;
    expect(result.result.failed.map((failure) => failure.key)).toEqual(["#hip_hop"]);
    expect(library.addTracks).toHaveBeenCalledWith("created-post", ["t1"]);
  });
});
