import { describe, expect, it } from "vitest";
import { parseMemoryFile } from "../../src/memory/transfer";

describe("parseMemoryFile", () => {
  it("accepts version 1", () => {
    expect(parseMemoryFile({ version: 1, artistTags: [], groupTags: [], trackTags: [] })).toEqual({
      version: 1,
      artistTags: [],
      groupTags: [],
      trackTags: [],
      artistSources: [],
    });
  });

  it("rejects anything else", () => {
    expect(() => parseMemoryFile({ version: 2, artistTags: [], groupTags: [], trackTags: [] })).toThrow(/Genre Box memory file/);
    expect(() => parseMemoryFile(null)).toThrow(/Genre Box memory file/);
  });
});
