import { describe, expect, it } from "vitest";

const sources = import.meta.glob("../src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;
const files = Object.entries(sources).map(([path, contents]) => ({ path: path.replace("../src/", ""), contents }));

/** The only place allowed to pick a concrete library. */
const COMPOSITION_ROOT = "main.tsx";
const CONCRETE = "library/spotify/";

describe("library boundary", () => {
  it("finds the sources it is meant to check", () => {
    expect(files.length).toBeGreaterThan(10);
    expect(files.some(({ path }) => path.startsWith(CONCRETE))).toBe(true);
  });

  it("keeps every concrete library inside its own folder", () => {
    const leaks = files
      .filter(({ path }) => !path.startsWith(CONCRETE) && path !== COMPOSITION_ROOT)
      .filter(({ contents }) => /spotify/i.test(contents))
      .map(({ path }) => path);
    expect(leaks).toEqual([]);
  });

  it("lets only the composition root import a concrete library", () => {
    const importers = files
      .filter(({ path }) => !path.startsWith(CONCRETE))
      .filter(({ contents }) => /from\s+["'][^"']*library\/spotify/.test(contents))
      .map(({ path }) => path);
    expect(importers).toEqual([COMPOSITION_ROOT]);
  });

  it("keeps the shared library interfaces free of concrete libraries", () => {
    const types = files.find(({ path }) => path === "library/types.ts");
    expect(types?.contents).not.toMatch(/spotify/i);
  });
});
