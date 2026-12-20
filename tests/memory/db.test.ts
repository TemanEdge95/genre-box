import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openMemory } from "../../src/memory/db";

describe("openMemory", () => {
  it("replaces memory on import and exports only tag records", async () => {
    const memory = await openMemory();
    await memory.saveArtist({
      providerId: "library",
      artistId: "a",
      artistName: "A",
      tags: ["#old"],
      updatedAt: "t",
    });
    await memory.replaceAll({
      version: 1,
      artistTags: [
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t2" },
      ],
      groupTags: [],
      trackTags: [],
      artistSources: [],
    });
    expect(await memory.getArtist("library", "a")).toBeNull();
    expect(await memory.exportAll()).toEqual({
      version: 1,
      artistTags: [
        { providerId: "library", artistId: "b", artistName: "B", tags: ["#post_punk"], updatedAt: "t2" },
      ],
      groupTags: [],
      trackTags: [],
      artistSources: [],
    });
  });
});
