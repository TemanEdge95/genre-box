import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { en } from "../../src/text/en";
import { ru } from "../../src/text/ru";

function shapeOf(value: unknown): unknown {
  if (typeof value === "function") return "function";
  if (Array.isArray(value)) return value.map(shapeOf);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shapeOf(entry)]));
  }
  return typeof value;
}

describe("message catalogs", () => {
  it("keeps the Russian catalog on the same keys as English", () => {
    expect(shapeOf(ru)).toEqual(shapeOf(en));
  });

  it("translates a visible English sentence", () => {
    expect(ru.settings.title).toBe("Настройки");
    expect(ru.actions.settings).toBe("Настройки");
    expect(en.settings.title).toBe("Settings");
  });

  it("keeps language names and the unknown account mark in the catalogs", () => {
    expect(en.locales.en).toBe("English");
    expect(en.locales.ru).toBe("Русский");
    expect(ru.locales.en).toBe("English");
    expect(ru.locales.ru).toBe("Русский");
    expect(en.account.unknown).toBe("—");
    expect(ru.account.unknown).toBe("—");
    expect(en.actions.choiceCount(en.plan.filters.ask, 0)).toBe("Ask 0");
    expect(ru.actions.choiceCount(ru.plan.filters.ask, 0)).toBe("Спросить 0");
    expect(en.genres.combined(["Wikidata", "MusicBrainz"])).toBe("Wikidata + MusicBrainz");
    expect(ru.genres.combined(["Wikidata", "MusicBrainz"])).toBe("Wikidata + MusicBrainz");
    expect(en.genres.fallback(["Discogs", "Wikidata"])).toBe("Discogs, or Wikidata");
    expect(ru.genres.fallback(["Discogs", "Wikidata"])).toBe("Discogs, или Wikidata");
    expect(en.actions.askAgain).toBe("Choose genres");
    expect(ru.actions.askAgain).toBe("Выбрать жанры");
    expect(en.settings.about).toBe("About");
    expect(ru.settings.about).toBe("О приложении");
    expect(en.library.newPlaylistDescription(["#post_punk"])).toBe("Tracks for these genres: #post_punk");
    expect(ru.library.newPlaylistDescription(["#post_punk"])).toBe("Треки для этих жанров: #post_punk");
  });

  it("keeps unused copy, file names, and trademarks out of the locale catalogs", () => {
    const english = readFileSync("src/text/en.ts", "utf8");
    const russian = readFileSync("src/text/ru.ts", "utf8");
    for (const catalog of [english, russian]) {
      expect(catalog).not.toMatch(/genre-box-memory\.json/);
      expect(catalog).not.toMatch(/Discogs|MusicBrainz|Wikidata|Spotify/);
      expect(catalog).not.toMatch(/keepHere/);
      expect(catalog).not.toMatch(/\bback:\s*"/);
    }
    expect("memoryFile" in en.settings).toBe(false);
    expect("keepHere" in en.compare).toBe(false);
    expect("back" in en.actions).toBe(false);
  });

  it("keeps language names out of the locale switcher module", () => {
    const source = readFileSync("src/text/index.ts", "utf8");
    expect(source).not.toMatch(/English|Русский/);
  });

  it("keeps genre-source joiners and live labels in the catalogs", () => {
    expect(readFileSync("src/genres/combine.ts", "utf8")).not.toMatch(/, else /);
    expect(readFileSync("src/genres/musicbrainz/source.ts", "utf8")).toMatch(/get label\(/);
    expect(readFileSync("src/genres/wikidata/source.ts", "utf8")).toMatch(/get label\(/);
  });
});
