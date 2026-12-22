import { describe, expect, it, vi } from "vitest";
import { createWikidataSource } from "../../src/genres/wikidata/source";
import { GenreLookupError } from "../../src/genres/types";
import { applyLocale } from "../../src/text";
import { names } from "../../src/text/names";

const hit = (id: string, text: string, description: string) => ({ id, label: text, description, match: { type: "label", text } });
const search = (...hits: unknown[]) => Response.json({ search: hits });
const claims = (...genreIds: string[]) =>
  Response.json({
    claims: {
      P136: genreIds.map((id) => ({ mainsnak: { datavalue: { value: { id } } }, rank: "normal" })),
    },
  });
const labels = (names: Record<string, string>) =>
  Response.json({
    entities: Object.fromEntries(Object.entries(names).map(([id, value]) => [id, { labels: { en: { value } } }])),
  });

function serve(routes: Record<string, () => Response>) {
  return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = new URL(String(input));
    const action = url.searchParams.get("action") ?? "";
    const route = routes[action];
    if (!route) throw new Error(`unexpected ${action}`);
    return route();
  });
}

describe("createWikidataSource", () => {
  it("reads the genres of the matching band and cleans their names", async () => {
    const fetchMock = serve({
      wbsearchentities: () =>
        search(hit("Q1", "Joy Division", "British post-punk band"), hit("Q2", "Joy Division", "2007 documentary film")),
      wbgetclaims: () => claims("Q10", "Q11"),
      wbgetentities: () => labels({ Q10: "post-punk", Q11: "electronic music" }),
    });
    const sleeps: number[] = [];
    const source = createWikidataSource({ fetch: fetchMock, sleep: async (ms) => void sleeps.push(ms), now: () => 0 });
    expect(source.isConfigured()).toBe(true);
    expect(await source.getArtistTags("Joy Division")).toEqual([
      { tag: "#post_punk", weight: 1 },
      { tag: "#electronic", weight: 1 },
    ]);
    expect(sleeps).toEqual([1000, 1000]);
  });

  it("sends the first request at once and waits only the rest of the Wikidata gap before the next", async () => {
    let now = 0;
    const sleeps: number[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      now += 250;
      const action = new URL(String(input)).searchParams.get("action");
      if (action === "wbsearchentities") return search(hit("Q1", "Joy Division", "British post-punk band"));
      if (action === "wbgetclaims") return claims("Q10");
      return labels({ Q10: "post-punk" });
    });
    const source = createWikidataSource({
      fetch: fetchMock,
      sleep: async (ms) => {
        sleeps.push(ms);
        now += ms;
      },
      now: () => now,
    });
    expect(await source.getArtistTags("Joy Division")).toEqual([{ tag: "#post_punk", weight: 1 }]);
    expect(sleeps).toEqual([750, 750]);
    const asked = String(fetchMock.mock.calls[0]?.[0]);
    expect(asked).toContain("origin=*");
    expect(fetchMock.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("skips a hit that is not a musician, a hit with another name, and one without genres", async () => {
    const source = createWikidataSource({
      fetch: serve({
        wbsearchentities: () =>
          search(
            hit("Q1", "Kino", "2010 film"),
            hit("Q2", "Kinoko", "Japanese band"),
            hit("Q3", "Kino", "Soviet rock band"),
            hit("Q4", "Kino", "Russian rock band"),
          ),
        wbgetclaims: (() => {
          let calls = 0;
          return () => (++calls === 1 ? claims() : claims("Q10"));
        })(),
        wbgetentities: () => labels({ Q10: "Russian rock" }),
      }),
      sleep: async () => {},
    });
    expect(await source.getArtistTags("Kino")).toEqual([{ tag: "#russian_rock", weight: 1 }]);
  });

  it("finds a Cyrillic name by searching in Russian", async () => {
    const fetchMock = serve({
      wbsearchentities: () => search(hit("Q1", "Земфира", "российская певица, поэт и композитор")),
      wbgetclaims: () => claims("Q10"),
      wbgetentities: () => labels({ Q10: "Russian rock" }),
    });
    const source = createWikidataSource({ fetch: fetchMock, sleep: async () => {} });
    expect(await source.getArtistTags("Земфира")).toEqual([{ tag: "#russian_rock", weight: 1 }]);
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get("language")).toBe("ru");
  });

  it("allows one slipped letter in a long name", async () => {
    const source = createWikidataSource({
      fetch: serve({
        wbsearchentities: () => search(hit("Q1", "Billie Eillish", "American singer-songwriter (born 2001)")),
        wbgetclaims: () => claims("Q10"),
        wbgetentities: () => labels({ Q10: "electropop" }),
      }),
      sleep: async () => {},
    });
    expect(await source.getArtistTags("Billie Eilish")).toEqual([{ tag: "#electropop", weight: 1 }]);
  });

  it("keeps every genre Wikidata lists, even when there are more than eight", async () => {
    const ids = Array.from({ length: 9 }, (_, index) => `Q${10 + index}`);
    const names = Object.fromEntries(ids.map((id, index) => [id, `Genre ${index}`]));
    const source = createWikidataSource({
      fetch: serve({
        wbsearchentities: () => search(hit("Q1", "Band", "British band")),
        wbgetclaims: () => claims(...ids),
        wbgetentities: () => labels(names),
      }),
      sleep: async () => {},
    });
    expect(await source.getArtistTags("Band")).toHaveLength(9);
  });

  it("returns nothing when no hit fits, and asks for a genre name only once", async () => {
    const empty = createWikidataSource({ fetch: serve({ wbsearchentities: () => search() }), sleep: async () => {} });
    expect(await empty.getArtistTags("Nobody")).toEqual([]);

    const fetchMock = serve({
      wbsearchentities: () => search(hit("Q1", "Band One", "British band")),
      wbgetclaims: () => claims("Q10"),
      wbgetentities: () => labels({ Q10: "shoegaze" }),
    });
    const source = createWikidataSource({ fetch: fetchMock, sleep: async () => {} });
    await source.getArtistTags("Band One");
    await source.getArtistTags("Band One");
    const labelCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("action=wbgetentities"));
    expect(labelCalls).toHaveLength(1);
  });

  it("waits and asks again after a 429, then gives up with a lookup error", async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const source = createWikidataSource({
      fetch: vi.fn(async () => (++calls === 1 ? new Response("slow down", { status: 429 }) : search())),
      sleep: async (ms) => void sleeps.push(ms),
    });
    expect(await source.getArtistTags("Anyone")).toEqual([]);
    expect(sleeps).toEqual([45000]);

    const blocked = createWikidataSource({
      fetch: vi.fn(async () => new Response("slow down", { status: 429 })),
      sleep: async () => {},
    });
    await expect(blocked.getArtistTags("Anyone")).rejects.toBeInstanceOf(GenreLookupError);
  });

  it("treats a refusal that retrying cannot fix as a lookup error right away", async () => {
    const fetchMock = vi.fn(async () => new Response("no", { status: 403 }));
    const source = createWikidataSource({ fetch: fetchMock, sleep: async () => {} });
    await expect(source.getArtistTags("Anyone")).rejects.toBeInstanceOf(GenreLookupError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("lets an abort through untouched", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
    const source = createWikidataSource({ fetch: vi.fn(async () => Promise.reject(abort)), sleep: async () => {} });
    await expect(source.getArtistTags("Anyone")).rejects.toBe(abort);
  });

  it("reads its name from the active locale catalog", () => {
    const source = createWikidataSource({ fetch: vi.fn(), sleep: async () => {} });
    applyLocale("en");
    expect(source.label).toBe(names.wikidata);
    applyLocale("ru");
    expect(source.label).toBe(names.wikidata);
    applyLocale("en");
  });
});
