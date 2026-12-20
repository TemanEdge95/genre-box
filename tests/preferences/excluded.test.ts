import { describe, expect, it } from "vitest";
import { readExcludedTags, writeExcludedTags } from "../../src/compare/excluded";

function storage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("excluded tags", () => {
  it("still reads tags saved under the old compare key", () => {
    const memory = storage({ "genre-box.compare-excluded-tags": JSON.stringify(["#punk"]) });
    expect(readExcludedTags(memory)).toEqual(["#punk"]);
  });

  it("saves tags under the shared excluded key", () => {
    const memory = storage({ "genre-box.compare-excluded-tags": JSON.stringify(["#old"]) });
    writeExcludedTags(memory, ["#archive"]);
    expect(memory.getItem("genre-box.excluded-tags")).toBe(JSON.stringify(["#archive"]));
    expect(readExcludedTags(memory)).toEqual(["#archive"]);
  });
});
