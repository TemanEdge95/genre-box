import { text } from "../../text";
import { names } from "../../text/names";
import { createPace } from "../pace";
import { GenreLookupError, type GenreSource } from "../types";
import { mapGenres } from "./map";

const USER_AGENT = "GenreBox/1.0 (personal playlist sorter)";
const MIN_SCORE = 80;
/** MusicBrainz answers a busy 503 to anonymous browser traffic. These waits, in seconds, come before each retry. */
const RETRY_WAITS = [2, 4, 8];
const BUSY = new Set([429, 502, 503, 504]);

export function createMusicBrainzSource(deps: {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now?: () => number;
}): GenreSource {
  const pace = createPace(1000, deps);
  async function call(url: string): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      if (attempt === 0) await pace.beforeRequest();
      else {
        await deps.sleep((RETRY_WAITS[attempt - 1] ?? 8) * 1000);
        pace.markStarted();
      }
      let busy = false;
      try {
        const response = await deps.fetch(url, {
          headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        });
        if (response.ok) return await response.json();
        if (!BUSY.has(response.status)) throw new GenreLookupError(text.genres.answered(names.musicbrainz, response.status));
        busy = true;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") throw error;
        if (error instanceof GenreLookupError) throw error;
        busy = true;
      }
      if (busy && attempt >= RETRY_WAITS.length) throw new GenreLookupError();
    }
  }

  return {
    id: "musicbrainz",
    get label() {
      return names.musicbrainz;
    },
    isConfigured: () => true,
    async getArtistTags(artistName) {
      const query = artistName.replaceAll('"', "");
      const found = await call(
        `https://musicbrainz.org/ws/2/artist?query=${encodeURIComponent(`artist:"${query}"`)}&fmt=json&limit=5`,
      );
      const artists =
        found && typeof found === "object" && "artists" in found && Array.isArray(found.artists) ? found.artists : [];
      const best = artists.reduce<{ id: string; score: number } | null>((winner, entry) => {
        if (!entry || typeof entry !== "object") return winner;
        const id = "id" in entry ? String(entry.id) : "";
        const score = "score" in entry ? Number(entry.score) : 0;
        if (!id || !Number.isFinite(score)) return winner;
        if (!winner || score > winner.score) return { id, score };
        return winner;
      }, null);
      if (!best || best.score < MIN_SCORE) return [];
      const detail = await call(`https://musicbrainz.org/ws/2/artist/${encodeURIComponent(best.id)}?inc=genres&fmt=json`);
      return detail ? mapGenres(detail) : [];
    },
  };
}
