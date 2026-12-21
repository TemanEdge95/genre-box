import { describe, expect, it, vi } from "vitest";
import { combineGenreSources, firstGenreAnswer } from "../../src/genres/combine";
import { GenreLookupError, type GenreSource, type GenreSuggestion } from "../../src/genres/types";
import { applyLocale, text } from "../../src/text";

const source = (answer: GenreSuggestion[] | Error, configured = true): GenreSource => ({
  id: "s",
  label: "S",
  isConfigured: () => configured,
  async getArtistTags() {
    if (answer instanceof Error) throw answer;
    return answer;
  },
});

describe("combineGenreSources", () => {
  it("ranks a tag that two sources give above a tag only one gives", async () => {
    const combined = combineGenreSources([
      source([
        { tag: "#post_punk", weight: 24 },
        { tag: "#rock", weight: 1 },
      ]),
      source([
        { tag: "#post_punk", weight: 100 },
        { tag: "#shoegaze", weight: 90 },
      ]),
    ]);
    const tags = (await combined.getArtistTags("A")).map((suggestion) => suggestion.tag);
    expect(tags[0]).toBe("#post_punk");
    expect(tags).toEqual(expect.arrayContaining(["#rock", "#shoegaze"]));
  });

  it("scales each source so a big count in one does not drown the other", async () => {
    const combined = combineGenreSources([
      source([{ tag: "#a", weight: 5000 }]),
      source([{ tag: "#b", weight: 2 }]),
    ]);
    const weights = new Map((await combined.getArtistTags("A")).map((suggestion) => [suggestion.tag, suggestion.weight]));
    expect(weights.get("#a")).toBe(100);
    expect(weights.get("#b")).toBe(100);
  });

  it("skips a source that failed while another answers", async () => {
    const combined = combineGenreSources([source(new GenreLookupError()), source([{ tag: "#punk", weight: 3 }])]);
    expect((await combined.getArtistTags("A")).map((suggestion) => suggestion.tag)).toEqual(["#punk"]);
  });

  it("fails only when every configured source failed", async () => {
    const combined = combineGenreSources([source(new GenreLookupError()), source(new Error("down"))]);
    await expect(combined.getArtistTags("A")).rejects.toBeInstanceOf(GenreLookupError);
  });

  it("ignores a source that is not configured, and is not configured when none is", async () => {
    const off = source(new Error("must not be asked"), false);
    expect(combineGenreSources([off]).isConfigured()).toBe(false);
    expect(await combineGenreSources([off, source([{ tag: "#punk", weight: 1 }])]).getArtistTags("A")).toEqual([
      { tag: "#punk", weight: 100 },
    ]);
  });

  it("asks configured sources in parallel", async () => {
    const started: string[] = [];
    let releaseFirst: () => void = () => {};
    const first: GenreSource = {
      id: "first",
      label: "First",
      isConfigured: () => true,
      async getArtistTags() {
        started.push("first");
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
        return [{ tag: "#punk", weight: 1 }];
      },
    };
    const second: GenreSource = {
      id: "second",
      label: "Second",
      isConfigured: () => true,
      async getArtistTags() {
        started.push("second");
        releaseFirst();
        return [{ tag: "#rock", weight: 1 }];
      },
    };
    const tags = (await combineGenreSources([first, second]).getArtistTags("A")).map((s) => s.tag);
    expect(started).toEqual(["first", "second"]);
    expect(tags.sort()).toEqual(["#punk", "#rock"]);
  });

  it("lets a stop through", async () => {
    const stop = Object.assign(new Error("Stopped."), { name: "AbortError" });
    await expect(combineGenreSources([source(stop)]).getArtistTags("A")).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("firstGenreAnswer", () => {
  it("keeps the first answer that has tags and does not ask the later sources", async () => {
    const later = source([{ tag: "#rock", weight: 9 }]);
    const asked = vi.fn(later.getArtistTags);
    later.getArtistTags = asked;
    const tags = await firstGenreAnswer([source([{ tag: "#post_punk", weight: 4 }]), later]).getArtistTags("A");
    expect(tags).toEqual([{ tag: "#post_punk", weight: 4 }]);
    expect(asked).not.toHaveBeenCalled();
  });

  it("asks the next source when the first returns nothing or fails", async () => {
    const empty = await firstGenreAnswer([source([]), source([{ tag: "#punk", weight: 2 }])]).getArtistTags("A");
    expect(empty).toEqual([{ tag: "#punk", weight: 2 }]);
    const failed = await firstGenreAnswer([
      source(new GenreLookupError()),
      source([{ tag: "#jazz", weight: 1 }]),
    ]).getArtistTags("A");
    expect(failed).toEqual([{ tag: "#jazz", weight: 1 }]);
  });

  it("fails only when every configured source failed, and skips one that is off", async () => {
    await expect(
      firstGenreAnswer([source(new GenreLookupError()), source(new Error("down"))]).getArtistTags("A"),
    ).rejects.toBeInstanceOf(GenreLookupError);
    const off = source(new Error("must not be asked"), false);
    expect(await firstGenreAnswer([off, source([])]).getArtistTags("A")).toEqual([]);
  });

  it("names combined and fallback sources from the active locale catalog", () => {
    const first = { ...source([]), label: "Discogs" };
    const second = { ...source([]), label: "Wikidata" };
    applyLocale("en");
    expect(combineGenreSources([first, second]).label).toBe(text.genres.combined(["Discogs", "Wikidata"]));
    expect(firstGenreAnswer([first, second]).label).toBe(text.genres.fallback(["Discogs", "Wikidata"]));
    applyLocale("ru");
    expect(combineGenreSources([first, second]).label).toBe(text.genres.combined(["Discogs", "Wikidata"]));
    expect(firstGenreAnswer([first, second]).label).toBe(text.genres.fallback(["Discogs", "Wikidata"]));
    applyLocale("en");
  });
});
