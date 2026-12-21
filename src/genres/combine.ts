import { text } from "../text";
import { GenreLookupError, type GenreSource, type GenreSuggestion } from "./types";

/** Each source reports weights on its own scale, so each is scaled until its strongest tag is 100. */
function scaled(suggestions: readonly GenreSuggestion[]): GenreSuggestion[] {
  const top = Math.max(0, ...suggestions.map((suggestion) => suggestion.weight));
  return suggestions.map((suggestion) => ({
    tag: suggestion.tag,
    weight: top > 0 ? Math.max(1, (suggestion.weight / top) * 100) : 100,
  }));
}

/**
 * Asks every configured source and merges what they say. A tag that several sources give ranks
 * higher. A source that fails is skipped while another still answers. The lookup fails only when
 * every configured source failed.
 */
export function combineGenreSources(sources: readonly GenreSource[]): GenreSource {
  return {
    id: "combined",
    get label() {
      return text.genres.combined(sources.map((source) => source.label));
    },
    isConfigured: () => sources.some((source) => source.isConfigured()),
    async getArtistTags(artistName) {
      const configured = sources.filter((candidate) => candidate.isConfigured());
      const settled = await Promise.all(
        configured.map(async (source) => {
          try {
            return { ok: true as const, value: scaled(await source.getArtistTags(artistName)) };
          } catch (error) {
            if (error instanceof Error && error.name === "AbortError") throw error;
            return { ok: false as const };
          }
        }),
      );
      const answers = settled.filter((entry) => entry.ok).map((entry) => entry.value);
      const failed = settled.length - answers.length;
      if (answers.length === 0 && failed > 0) throw new GenreLookupError();
      const weights = new Map<string, number>();
      for (const answer of answers) {
        for (const suggestion of answer) weights.set(suggestion.tag, (weights.get(suggestion.tag) ?? 0) + suggestion.weight);
      }
      return [...weights.entries()]
        .map(([tag, weight]) => ({ tag, weight }))
        .sort((left, right) => right.weight - left.weight || (left.tag < right.tag ? -1 : 1));
    },
  };
}

/**
 * Asks sources in order and keeps the first answer that has tags. Later sources are not asked.
 * A source that returns nothing, or that fails, is skipped. The lookup fails only when every
 * configured source failed.
 */
export function firstGenreAnswer(sources: readonly GenreSource[]): GenreSource {
  return {
    id: "first",
    get label() {
      return text.genres.fallback(sources.map((source) => source.label));
    },
    isConfigured: () => sources.some((source) => source.isConfigured()),
    async getArtistTags(artistName) {
      const configured = sources.filter((source) => source.isConfigured());
      let failed = 0;
      for (const source of configured) {
        try {
          const tags = await source.getArtistTags(artistName);
          if (tags.length > 0) return tags;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") throw error;
          failed += 1;
        }
      }
      if (configured.length > 0 && failed === configured.length) throw new GenreLookupError();
      return [];
    },
  };
}
