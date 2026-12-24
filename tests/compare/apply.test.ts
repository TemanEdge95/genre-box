import { describe, expect, it, vi } from "vitest";
import { applyCompare, confirmCompare, continueCompare, movesFor } from "../../src/compare/apply";
import type { CompareGroup } from "../../src/compare/find";
import { LibraryQuotaError, type LibraryProvider } from "../../src/library/types";
import { text } from "../../src/text";
import { testBrand } from "../support/brand";
import { testTagging } from "../support/tagging";

const group: CompareGroup = {
  artistId: "ada",
  artistName: "Ada",
  sides: [
    { playlistId: "post", playlistName: "Post Punk", tracks: [{ id: "t1", name: "Song" }] },
    { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t1", name: "Song" }, { id: "t2", name: "Live" }] },
  ],
};

describe("movesFor", () => {
  it("adds tracks the chosen playlist lacks, then removes that artist's tracks from the others", () => {
    expect(movesFor(group, "post")).toEqual({
      add: [{ playlistId: "post", trackIds: ["t2"] }],
      remove: [{ playlistId: "rock", trackIds: ["t1", "t2"] }],
    });
  });

  it("adds every track of the artist to a tagged playlist they are not in yet", () => {
    expect(movesFor(group, "wave")).toEqual({
      add: [{ playlistId: "wave", trackIds: ["t1", "t2"] }],
      remove: [
        { playlistId: "post", trackIds: ["t1"] },
        { playlistId: "rock", trackIds: ["t1", "t2"] },
      ],
    });
  });

  it("leaves a held-back track where it is and still moves the rest of the artist", () => {
    expect(movesFor(group, "post", new Set(["t2"]))).toEqual({
      add: [],
      remove: [{ playlistId: "rock", trackIds: ["t1"] }],
    });
  });

  it("moves every track of the artist into a playlist that will be created", () => {
    expect(movesFor(group, "create-1")).toEqual({
      add: [{ playlistId: "create-1", trackIds: ["t1", "t2"] }],
      remove: [
        { playlistId: "post", trackIds: ["t1"] },
        { playlistId: "rock", trackIds: ["t1", "t2"] },
      ],
    });
  });
});

describe("applyCompare", () => {
  function library() {
    const addTracks = vi.fn(async () => {});
    const removeTracks = vi.fn(async () => {});
    const provider = {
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
      async listPlaylists() {
        return [];
      },
      async getItems() {
        return [];
      },
      async createPlaylist(input) {
        return { id: "new", name: input.name, description: input.description, trackCount: 0, canAddTracks: true };
      },
      addTracks,
      removeTracks,
    } satisfies LibraryProvider;
    return { provider, addTracks, removeTracks };
  }

  it("moves an artist into a tagged playlist they are not in yet", async () => {
    const { provider, addTracks, removeTracks } = library();
    const result = await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "wave"]]),
    });
    expect(addTracks).toHaveBeenCalledWith("wave", ["t1", "t2"]);
    expect(removeTracks).toHaveBeenCalledWith("post", ["t1"]);
    expect(removeTracks).toHaveBeenCalledWith("rock", ["t1", "t2"]);
    expect(result.failed).toEqual([]);
  });

  it("adds before it removes, and writes nothing for an artist with no choice", async () => {
    const { provider, addTracks, removeTracks } = library();
    const order: string[] = [];
    addTracks.mockImplementation(async () => {
      order.push("add");
    });
    removeTracks.mockImplementation(async () => {
      order.push("remove");
    });
    const result = await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
    });
    expect(order).toEqual(["add", "remove"]);
    expect(result.added).toEqual([{ playlistId: "post", trackIds: ["t2"] }]);
    expect(result.removed).toEqual([{ playlistId: "rock", trackIds: ["t1", "t2"] }]);
    expect(result.failed).toEqual([]);

    addTracks.mockClear();
    removeTracks.mockClear();
    await applyCompare({ provider, groups: [group], choices: new Map() });
    expect(addTracks).not.toHaveBeenCalled();
    expect(removeTracks).not.toHaveBeenCalled();
  });

  it("leaves the other playlists alone when the add fails, and stops the update on a quota error", async () => {
    const failed = library();
    failed.addTracks.mockRejectedValue(new Error("Add failed"));
    const result = await applyCompare({
      provider: failed.provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
    });
    expect(result.failed).toEqual([
      { playlistId: "post", trackIds: ["t2"], message: "Add failed", action: "add", pendingRemoves: [{ playlistId: "rock", trackIds: ["t1", "t2"] }] },
    ]);
    expect(failed.removeTracks).not.toHaveBeenCalled();

    const blocked = library();
    blocked.addTracks.mockRejectedValue(new LibraryQuotaError(null));
    const stopped = await applyCompare({
      provider: blocked.provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
    });
    expect(stopped.stopped?.reason).toBe("quota");
    expect(blocked.removeTracks).not.toHaveBeenCalled();
  });

  it("writes the chosen moves without reading the playlists again", async () => {
    const { provider, addTracks, removeTracks } = library();
    const listPlaylists = vi.spyOn(provider, "listPlaylists");
    const getItems = vi.spyOn(provider, "getItems");
    const outcome = await confirmCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
    });
    expect(outcome.status).toBe("applied");
    expect(listPlaylists).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
    expect(addTracks).toHaveBeenCalledWith("post", ["t2"]);
    expect(removeTracks).toHaveBeenCalledWith("rock", ["t1", "t2"]);
    if (outcome.status === "applied") {
      expect(outcome.result.added).toEqual([{ playlistId: "post", trackIds: ["t2"] }]);
      expect(outcome.result.removed).toEqual([{ playlistId: "rock", trackIds: ["t1", "t2"] }]);
    }
  });

  it("creates a chosen playlist, then moves the artist into it", async () => {
    const { provider, addTracks, removeTracks } = library();
    const createPlaylist = vi.spyOn(provider, "createPlaylist");
    const result = await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "create-1"]]),
      creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1", "#archive2"] }],
    });
    expect(createPlaylist).toHaveBeenCalledWith({
      name: "My playlist 1",
      description: "tags: #archive1 #archive2",
      isPublic: false,
    });
    expect(addTracks).toHaveBeenCalledWith("new", ["t1", "t2"]);
    expect(removeTracks).toHaveBeenCalledWith("post", ["t1"]);
    expect(removeTracks).toHaveBeenCalledWith("rock", ["t1", "t2"]);
    expect(result.added).toEqual([{ playlistId: "new", trackIds: ["t1", "t2"] }]);
  });

  it("creates a playlist with the typed name and the same tagged description as sort", async () => {
    const { provider } = library();
    provider.tagging = {
      ...testTagging,
      newPlaylist: ({ name, tags }) => ({
        name,
        description: text.library.newPlaylistDescription(tags),
        isPublic: false,
      }),
    };
    const createPlaylist = vi.spyOn(provider, "createPlaylist");
    await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "create-1"]]),
      creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1", "#archive2"] }],
    });
    expect(createPlaylist).toHaveBeenCalledWith({
      name: "My playlist 1",
      description: "Tracks for these genres: #archive1 #archive2",
      isPublic: false,
    });
  });

  it("writes none. in the description when a created playlist has no tags", async () => {
    const { provider } = library();
    provider.tagging = {
      ...testTagging,
      newPlaylist: ({ name, tags }) => ({
        name,
        description: text.library.newPlaylistDescription(tags),
        isPublic: false,
      }),
    };
    const createPlaylist = vi.spyOn(provider, "createPlaylist");
    await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "create-1"]]),
      creates: [{ key: "create-1", name: "My playlist 1", tags: [] }],
    });
    expect(createPlaylist).toHaveBeenCalledWith({
      name: "My playlist 1",
      description: "Tracks for these genres: none.",
      isPublic: false,
    });
  });

  it("keeps the first artist's writes when a later artist hits the quota", async () => {
    const second: CompareGroup = {
      artistId: "bea",
      artistName: "Bea",
      sides: [
        { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "b1", name: "Other" }] },
        { playlistId: "drive", playlistName: "Night Drive", tracks: [{ id: "b1", name: "Other" }] },
      ],
    };
    const { provider, addTracks, removeTracks } = library();
    addTracks.mockImplementation(async (_playlistId, trackIds) => {
      if (trackIds.includes("b1")) throw new LibraryQuotaError(null);
    });
    const result = await applyCompare({
      provider,
      groups: [group, second],
      choices: new Map([["ada", "post"], ["bea", "post"]]),
    });
    expect(result.added).toEqual([{ playlistId: "post", trackIds: ["t2"] }]);
    expect(result.removed).toEqual([{ playlistId: "rock", trackIds: ["t1", "t2"] }]);
    expect(result.stopped?.reason).toBe("quota");
    expect(result.parts?.some((part) => part.artistId === "bea" && part.status !== "done")).toBe(true);
    expect(removeTracks).toHaveBeenCalledTimes(1);
  });

  it("continues only the unfinished compare writes", async () => {
    const second: CompareGroup = {
      artistId: "bea",
      artistName: "Bea",
      sides: [
        { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "b1", name: "Other" }] },
        { playlistId: "drive", playlistName: "Night Drive", tracks: [{ id: "b1", name: "Other" }] },
      ],
    };
    const { provider, addTracks, removeTracks } = library();
    let blocked = true;
    addTracks.mockImplementation(async (_playlistId, trackIds) => {
      if (blocked && trackIds.includes("b1")) throw new LibraryQuotaError(null);
    });
    const stopped = await applyCompare({
      provider,
      groups: [group, second],
      choices: new Map([["ada", "post"], ["bea", "post"]]),
    });
    blocked = false;
    addTracks.mockClear();
    removeTracks.mockClear();
    const continued = await continueCompare({
      provider,
      groups: [group, second],
      choices: new Map([["ada", "post"], ["bea", "post"]]),
      result: stopped,
    });
    expect(addTracks).toHaveBeenCalledTimes(1);
    expect(addTracks).toHaveBeenCalledWith("post", ["b1"]);
    expect(removeTracks).toHaveBeenCalledWith("rock", ["b1"]);
    expect(removeTracks).toHaveBeenCalledWith("drive", ["b1"]);
    expect(continued.added).toEqual([
      { playlistId: "post", trackIds: ["t2"] },
      { playlistId: "post", trackIds: ["b1"] },
    ]);
    expect(continued.stopped).toBeUndefined();
  });

  it("on continue, skips an unknown add when the kept playlist already has the tracks", async () => {
    const { provider, addTracks, removeTracks } = library();
    addTracks.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const stopped = await applyCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
    });
    expect(stopped.parts?.some((part) => part.action === "add" && part.status === "unknown")).toBe(true);
    expect(removeTracks).not.toHaveBeenCalled();
    addTracks.mockClear();
    const getItems = vi.spyOn(provider, "getItems").mockResolvedValue([
      { id: "t1", name: "Song", kind: "track", artists: [{ id: "ada", name: "Ada" }] },
      { id: "t2", name: "Live", kind: "track", artists: [{ id: "ada", name: "Ada" }] },
    ]);
    const continued = await continueCompare({
      provider,
      groups: [group],
      choices: new Map([["ada", "post"]]),
      result: stopped,
    });
    expect(getItems).toHaveBeenCalledWith("post");
    expect(addTracks).not.toHaveBeenCalled();
    expect(removeTracks).toHaveBeenCalledWith("rock", ["t1", "t2"]);
    expect(continued.stopped).toBeUndefined();
  });
});
