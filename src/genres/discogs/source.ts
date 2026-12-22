import { text } from "../../text";
import { names as trademarks } from "../../text/names";
import { normalizeTag, type Tag } from "../../tags/normalize";
import { createPace } from "../pace";
import { GenreLookupError, type GenreSetup, type GenreSource, type GenreSuggestion } from "../types";

const TOKEN_STORAGE = "genre-box.discogs.token";
const TOKEN_FIELD = "token";
const USER_AGENT = "GenreBox/1.0 (personal playlist sorter)";
/** Discogs allows 60 requests a minute. */
const SPACING_MS = 1100;
const RETRY_WAITS = [6, 12, 24];
interface Result {
  title?: unknown;
  style?: unknown;
  genre?: unknown;
}

function names(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

/** Discogs titles a result "Artist - Title". A numbered artist, such as "Boys (2)", keeps its number. */
function isBy(artistName: string, title: unknown): boolean {
  if (typeof title !== "string") return false;
  const wanted = artistName.trim().toLowerCase();
  const head = title.toLowerCase();
  return head.startsWith(`${wanted} - `) || new RegExp(`^${wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\(\\d+\\) - `).test(head);
}

export function createDiscogsSource(deps: {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now?: () => number;
  storage: Storage;
  /**
   * The key and secret of this app's own Discogs application. With them the source works without the
   * user pasting anything. A personal token that the user saves is used instead.
   */
  defaultCredentials?: { key: string; secret: string };
}): GenreSource & GenreSetup {
  const pace = createPace(SPACING_MS, deps);
  const readToken = () => (deps.storage.getItem(TOKEN_STORAGE) ?? "").trim();
  const builtIn = deps.defaultCredentials?.key && deps.defaultCredentials.secret ? deps.defaultCredentials : null;
  /** The Authorization header to send, or null when there is neither a token nor a built-in key. */
  const authorization = (): string | null => {
    const token = readToken();
    if (token) return `Discogs token=${token}`;
    return builtIn ? `Discogs key=${builtIn.key}, secret=${builtIn.secret}` : null;
  };

  async function search(artistName: string): Promise<{ results?: Result[] } | null> {
    const url = new URL("https://api.discogs.com/database/search");
    url.searchParams.set("artist", artistName);
    url.searchParams.set("type", "master");
    url.searchParams.set("per_page", "50");
    for (let attempt = 0; ; attempt++) {
      if (attempt === 0) await pace.beforeRequest();
      else {
        await deps.sleep((RETRY_WAITS[attempt - 1] ?? 24) * 1000);
        pace.markStarted();
      }
      let busy = false;
      try {
        const response = await deps.fetch(url.toString(), {
          headers: { Accept: "application/json", Authorization: authorization() ?? "", "User-Agent": USER_AGENT },
        });
        if (response.ok) return (await response.json()) as { results?: Result[] };
        if (response.status === 404) return null;
        if (response.status === 401) throw new GenreLookupError(text.genres.discogs.refused(trademarks.discogs));
        if (response.status === 429 || response.status >= 500) busy = true;
        else throw new GenreLookupError(text.genres.answered(trademarks.discogs, response.status));
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") throw error;
        if (error instanceof GenreLookupError) throw error;
        busy = true;
      }
      if (busy && attempt >= RETRY_WAITS.length) throw new GenreLookupError();
    }
  }

  return {
    id: "discogs",
    get label() {
      return trademarks.discogs;
    },
    get credit() {
      return { text: text.genres.discogs.credit(trademarks.discogs), url: "https://www.discogs.com" };
    },
    isConfigured: () => authorization() !== null,
    get caption() {
      return builtIn ? text.genres.discogs.caption : undefined;
    },
    fields: [{
      id: TOKEN_FIELD,
      get label() {
        return builtIn ? text.genres.discogs.tokenLabelOptional(trademarks.discogs) : text.genres.discogs.tokenLabel(trademarks.discogs);
      },
      get hint() {
        return builtIn ? text.settings.discogsTokenHint : text.settings.discogsTokenRequiredHint(trademarks.discogs);
      },
    }],
    details: [{
      get label() {
        return text.genres.discogs.tokenLink;
      },
      value: "https://www.discogs.com/settings/developers",
    }],
    getValue: (fieldId) => (fieldId === TOKEN_FIELD ? readToken() : ""),
    setValue(fieldId, value) {
      if (fieldId !== TOKEN_FIELD) return;
      const next = value.trim();
      if (next) deps.storage.setItem(TOKEN_STORAGE, next);
      else deps.storage.removeItem(TOKEN_STORAGE);
    },
    async getArtistTags(artistName): Promise<GenreSuggestion[]> {
      if (authorization() === null) return [];
      const found = await search(artistName);
      const own = (found?.results ?? []).filter((result) => isBy(artistName, result.title));
      if (own.length === 0) return [];
      // A style is more exact than a genre, so genres count only when no release has a style.
      const count = (pick: (result: Result) => string[]) => {
        const counts = new Map<string, number>();
        for (const result of own) {
          for (const tag of new Set(pick(result).map((name) => normalizeTag(name)).filter((tag): tag is Tag => tag !== null))) {
            counts.set(tag, (counts.get(tag) ?? 0) + 1);
          }
        }
        return counts;
      };
      let counts = count((result) => names(result.style));
      if (counts.size === 0) counts = count((result) => names(result.genre));
      return [...counts.entries()]
        .filter(([, releases]) => releases >= 2 || releases / own.length >= 0.15)
        .map(([tag, weight]) => ({ tag, weight }))
        .sort((left, right) => right.weight - left.weight);
    },
  };
}
