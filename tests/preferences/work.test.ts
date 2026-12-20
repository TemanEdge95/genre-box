import { describe, expect, it } from "vitest";
import { parseMemoryFile } from "../../src/memory/transfer";
import { readSavedWork, writeSavedWork, type SetupSection } from "../../src/preferences/work";

function section(stored: Record<string, string>): SetupSection {
  return {
    label: "Library",
    fields: [{ id: "client", label: "Client" }],
    getValue: (id) => stored[id] ?? "",
    setValue: (id, value) => {
      stored[id] = value;
    },
  };
}

describe("saved work", () => {
  it("keeps keys, tags, genres, and the open sort in one file", () => {
    const values: Record<string, string> = { client: "abc" };
    const storage = new Map<string, string>();
    const memory = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    } as unknown as Storage;
    memory.setItem("genre-box.compare-excluded-tags", JSON.stringify(["#punk"]));
    memory.setItem("genre-box.playlist-layout", "grid");
    memory.setItem("genre-box.draft", JSON.stringify({ plan: { sourcePlaylistId: "p" } }));

    const file = parseMemoryFile({
      version: 1,
      artistTags: [{ providerId: "library", artistId: "a", artistName: "A", tags: ["#punk"], updatedAt: "t" }],
      groupTags: [],
      trackTags: [],
      artistSources: [{ providerId: "library", artistId: "a", artistName: "A", playlistTags: ["#punk"], sourceTags: [], updatedAt: "t" }],
      preferences: readSavedWork(memory, [section(values)]),
    });

    const restoredValues: Record<string, string> = {};
    const restored = new Map<string, string>();
    const next = {
      getItem: (key: string) => restored.get(key) ?? null,
      setItem: (key: string, value: string) => void restored.set(key, value),
      removeItem: (key: string) => void restored.delete(key),
    } as unknown as Storage;
    writeSavedWork(next, file.preferences!, [section(restoredValues)]);

    expect(file.artistTags).toHaveLength(1);
    expect(file.artistSources).toHaveLength(1);
    expect(restoredValues.client).toBe("abc");
    expect(next.getItem("genre-box.excluded-tags")).toBe(JSON.stringify(["#punk"]));
    expect(next.getItem("genre-box.playlist-layout")).toBe("grid");
    expect(JSON.parse(next.getItem("genre-box.draft") ?? "null")).toEqual({ plan: { sourcePlaylistId: "p" } });
  });

  it("still accepts a file that only has the tag records", () => {
    expect(parseMemoryFile({ version: 1, artistTags: [], groupTags: [], trackTags: [] }).preferences).toBeUndefined();
  });
});
