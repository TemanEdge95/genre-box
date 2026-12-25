import { describe, expect, it } from "vitest";
import { applyScheme, readScheme, saveScheme } from "../../src/preferences/scheme";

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

describe("scheme preference", () => {
  it("follows the device when nothing is saved", () => {
    expect(readScheme(storage(), { matches: true })).toBe("light");
    expect(readScheme(storage(), { matches: false })).toBe("dark");
  });

  it("keeps a saved Light or Dark choice over the device setting", () => {
    expect(readScheme(storage({ "genre-box.scheme": "dark" }), { matches: true })).toBe("dark");
    expect(readScheme(storage({ "genre-box.scheme": "light" }), { matches: false })).toBe("light");
  });

  it("saves the chosen scheme", () => {
    const memory = storage();
    saveScheme("light", memory);
    expect(memory.getItem("genre-box.scheme")).toBe("light");
    expect(readScheme(memory, { matches: false })).toBe("light");
  });

  it("follows the device when the saved value is unknown", () => {
    expect(readScheme(storage({ "genre-box.scheme": "neon" }), { matches: true })).toBe("light");
  });

  it("sets data-scheme on the page root", () => {
    applyScheme("light");
    expect(document.documentElement.dataset.scheme).toBe("light");
    applyScheme("dark");
    expect(document.documentElement.dataset.scheme).toBe("dark");
  });
});
