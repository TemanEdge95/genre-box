import type { GenreSetup, GenreSource } from "../types";
import { mapTopTags } from "./map";

const KEY = "genre-box.lastfm.key";

export function createLastFmSource(deps: { fetch: typeof fetch; storage: Storage }): GenreSource & GenreSetup {
  return {
    id: "lastfm",
    label: "Last.fm",
    isConfigured: () => Boolean(deps.storage.getItem(KEY)),
    getApiKey: () => deps.storage.getItem(KEY),
    setApiKey: (value) => {
      if (value) deps.storage.setItem(KEY, value);
      else deps.storage.removeItem(KEY);
    },
    async getArtistTags(artistName) {
      const key = deps.storage.getItem(KEY);
      if (!key) return [];
      try {
        const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getTopTags&artist=${encodeURIComponent(artistName)}&api_key=${encodeURIComponent(key)}&format=json`;
        const response = await deps.fetch(url);
        if (!response.ok) return [];
        return mapTopTags(await response.json());
      } catch {
        return [];
      }
    },
  };
}
