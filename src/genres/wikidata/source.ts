import { normalizeTag, type Tag } from "../../tags/normalize";
import { text } from "../../text";
import { names } from "../../text/names";
import { createPace } from "../pace";
import { GenreLookupError, type GenreSource, type GenreSuggestion } from "../types";

const API = "https://www.wikidata.org/w/api.php";
/**
 * Wikidata publishes no limit. Measured, it lets 10 to 20 calls through, then answers 429 and asks
 * for about 41 seconds. A browser cannot read that wait, so the retries wait a little longer.
 */
const SPACING_MS = 1000;
const RETRY_WAITS = [45, 60, 90];
/** A search hit counts as a musician or band only when its description says so. */
const ARTIST_WORDS =
  /\b(band|singer|rapper|musician|duo|group|composer|dj|producer|songwriter|ensemble|vocalist|artist|trio|quartet|orchestra|collective|project)\b|групп|певец|певиц|рэпер|музыкант|композитор|дуэт|исполнител|ансамбл|продюсер|диджей|артист/i;

function simplified(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function distance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row++) {
    const current = [row];
    for (let column = 1; column <= right.length; column++) {
      current[column] = Math.min(
        (previous[column] ?? 0) + 1,
        (current[column - 1] ?? 0) + 1,
        (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

/** The hit is the one asked for. One slipped letter is allowed in a long name, as aliases have typos. */
function sameName(wanted: string, found: string): boolean {
  const left = simplified(wanted);
  const right = simplified(found);
  if (!left || !right) return false;
  return left === right || (left.length >= 6 && distance(left, right) <= 1);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function createWikidataSource(deps: {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now?: () => number;
}): GenreSource {
  const pace = createPace(SPACING_MS, deps);
  /** A genre keeps its name for good, so it is asked for once. */
  const genreNames = new Map<string, string | null>();

  async function call(params: Record<string, string>): Promise<Record<string, unknown>> {
    const url = new URL(API);
    for (const [key, value] of Object.entries({ ...params, format: "json", origin: "*" })) url.searchParams.set(key, value);
    for (let attempt = 0; ; attempt++) {
      if (attempt === 0) await pace.beforeRequest();
      else {
        await deps.sleep((RETRY_WAITS[attempt - 1] ?? 90) * 1000);
        pace.markStarted();
      }
      let busy = false;
      try {
        const response = await deps.fetch(url.toString());
        if (response.ok) {
          const body = record(await response.json());
          const error = record(body.error);
          if (typeof error.code !== "string") return body;
          if (error.code !== "ratelimited" && error.code !== "maxlag") {
            throw new GenreLookupError(text.genres.answered(names.wikidata, error.code));
          }
          busy = true;
        } else if (response.status === 429 || response.status >= 500) busy = true;
        else throw new GenreLookupError(text.genres.answered(names.wikidata, response.status));
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") throw error;
        if (error instanceof GenreLookupError) throw error;
        busy = true;
      }
      if (busy && attempt >= RETRY_WAITS.length) throw new GenreLookupError();
    }
  }

  async function genresOf(entityId: string): Promise<string[]> {
    const body = await call({ action: "wbgetclaims", entity: entityId, property: "P136" });
    const claims = record(body.claims).P136;
    const list = Array.isArray(claims) ? claims : [];
    const ids: string[] = [];
    for (const claim of list) {
      const entry = record(claim);
      if (entry.rank === "deprecated") continue;
      const id = record(record(record(entry.mainsnak).datavalue).value).id;
      if (typeof id === "string" && !ids.includes(id)) ids.push(id);
    }
    return ids;
  }

  async function nameGenres(ids: string[]): Promise<string[]> {
    const missing = ids.filter((id) => !genreNames.has(id));
    if (missing.length > 0) {
      const body = await call({ action: "wbgetentities", ids: missing.join("|"), props: "labels", languages: "en" });
      const entities = record(body.entities);
      for (const id of missing) {
        const label = record(record(record(entities[id]).labels).en).value;
        genreNames.set(id, typeof label === "string" ? label : null);
      }
    }
    return ids.flatMap((id) => {
      const name = genreNames.get(id);
      return name ? [name] : [];
    });
  }

  return {
    id: "wikidata",
    get label() {
      return names.wikidata;
    },
    isConfigured: () => true,
    async getArtistTags(artistName): Promise<GenreSuggestion[]> {
      const name = artistName.trim();
      if (!name) return [];
      const language = /[\u0400-\u04FF]/.test(name) ? "ru" : "en";
      const found = await call({
        action: "wbsearchentities",
        search: name,
        language,
        uselang: language,
        type: "item",
        limit: "8",
      });
      const hits = Array.isArray(found.search) ? found.search.map(record) : [];
      for (const hit of hits) {
        const id = typeof hit.id === "string" ? hit.id : "";
        const description = typeof hit.description === "string" ? hit.description : "";
        const matched = typeof record(hit.match).text === "string" ? String(record(hit.match).text) : "";
        if (!id || !ARTIST_WORDS.test(description) || !sameName(name, matched)) continue;
        const genreIds = await genresOf(id);
        if (genreIds.length === 0) continue;
        const tags = new Set<Tag>();
        for (const label of await nameGenres(genreIds)) {
          const tag = normalizeTag(label.replace(/\s+music$/i, ""));
          if (tag) tags.add(tag);
        }
        return [...tags].map((tag) => ({ tag, weight: 1 }));
      }
      return [];
    },
  };
}
