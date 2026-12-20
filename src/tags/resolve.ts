import type { GenreSuggestion } from "../genres/types";
import type { ArtistRef, LibraryItem } from "../library/types";
import type { ArtistTagRecord, GroupTagRecord, TrackTagRecord } from "../memory/types";
import { uniqueTags, type Tag } from "./normalize";

export type { ArtistTagRecord, GroupTagRecord, TrackTagRecord };

export type Resolution =
  | { status: "ready"; tags: Tag[]; reason: "group" | "artists" | "track" | "playlists" }
  | { status: "ask"; suggestions: Tag[] };

/** The first credited artist with an id, or the only artist when the track has one. */
export function mainArtistOf(artists: readonly ArtistRef[]): ArtistRef | undefined {
  return artists.find((artist) => artist.id);
}

export function artistIdsOf(artists: readonly ArtistRef[]): string[] {
  const main = mainArtistOf(artists);
  return main ? [main.id] : [];
}

export function rankSuggestions(input: {
  artists: readonly ArtistRef[];
  saved: ReadonlyArray<{ artistId: string; tags: readonly Tag[] }>;
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
}): Tag[] {
  const scores = new Map<string, { artists: Set<string>; weight: number; saved: boolean }>();
  const add = (tag: Tag, artistId: string, weight: number, saved: boolean) => {
    const score = scores.get(tag) ?? { artists: new Set<string>(), weight: 0, saved: false };
    score.artists.add(artistId);
    score.weight += weight;
    score.saved = score.saved || saved;
    scores.set(tag, score);
  };
  for (const record of input.saved) {
    for (const tag of uniqueTags(record.tags)) add(tag, record.artistId, 0, true);
  }
  for (const artistId of artistIdsOf(input.artists)) {
    for (const suggestion of input.genreByArtistId.get(artistId) ?? []) {
      add(suggestion.tag, artistId, suggestion.weight, false);
    }
  }
  const ranked = [...scores.entries()].sort((left, right) => {
    const byArtists = right[1].artists.size - left[1].artists.size;
    if (byArtists !== 0) return byArtists;
    const byWeight = right[1].weight - left[1].weight;
    if (byWeight !== 0) return byWeight;
    return left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0;
  });
  const saved = ranked.filter((entry) => entry[1].saved).map(([tag]) => tag);
  const extra = ranked.filter((entry) => !entry[1].saved).map(([tag]) => tag);
  return [...saved, ...extra];
}

export function resolveItem(input: {
  item: LibraryItem;
  group: GroupTagRecord | null;
  savedArtists: ArtistTagRecord[];
  track: TrackTagRecord | null;
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
  /**
   * The tags of the user's tagged playlists that already hold the artist. A playlist tag is used
   * on its own only when the genre lookup for that artist also lists it.
   */
  playlistTagsByArtistId?: ReadonlyMap<string, readonly Tag[]>;
  excluded?: readonly Tag[];
}): Resolution {
  const banned = new Set(input.excluded ?? []);
  const kept = (tags: readonly Tag[]) => uniqueTags(tags).filter((tag) => !banned.has(tag));
  const artistIds = artistIdsOf(input.item.artists);
  if (artistIds.length === 0) return { status: "ask", suggestions: [] };
  const fromPlaylists = (id: string): Tag[] => kept(input.playlistTagsByArtistId?.get(id) ?? []);
  const genreTags = (id: string): Set<Tag> =>
    new Set(kept((input.genreByArtistId.get(id) ?? []).map((suggestion) => suggestion.tag)));
  const confirmedPlaylists = (id: string): Tag[] => fromPlaylists(id).filter((tag) => genreTags(id).has(tag));
  // The first artist on the track decides. A guest does not block the track, and does not add tags.
  const mainId = input.item.artists.find((artist) => artist.id)?.id;
  const mainTags = mainId ? confirmedPlaylists(mainId) : [];
  if (mainId && mainTags.length > 0) {
    return { status: "ready", tags: mainTags, reason: "playlists" };
  }
  const genreByArtistId = new Map(
    [...input.genreByArtistId].map(([artistId, suggestions]) => [
      artistId,
      suggestions.filter((suggestion) => !banned.has(suggestion.tag)),
    ]),
  );
  const main = mainArtistOf(input.item.artists);
  return {
    status: "ask",
    suggestions: rankSuggestions({
      artists: main ? [main] : [],
      saved: artistIds.flatMap((artistId) => {
        const tags = fromPlaylists(artistId);
        return tags.length > 0 ? [{ artistId, tags }] : [];
      }),
      genreByArtistId,
    }),
  };
}

/**
 * What one saved choice covers. `track` is this track alone. `artist` is every track by the same
 * artists on the open plan.
 */
export type ChoiceScope = "track" | "artist";

export function recordsForChoice(input: {
  providerId: string;
  trackId: string;
  artists: ArtistRef[];
  existingArtistIds: ReadonlySet<string>;
  tags: Tag[];
  now: string;
  /** Defaults to `artist`. A track without artist ids can only be saved by itself. */
  scope?: ChoiceScope;
}): {
  group: GroupTagRecord | null;
  artists: ArtistTagRecord[];
  track: TrackTagRecord | null;
} {
  const tags = uniqueTags(input.tags);
  const ids = artistIdsOf(input.artists);
  if (ids.length === 0 || input.scope === "track") {
    return {
      group: null,
      artists: [],
      track: { providerId: input.providerId, trackId: input.trackId, tags, updatedAt: input.now },
    };
  }
  const main = mainArtistOf(input.artists);
  return {
    group: { providerId: input.providerId, artistIds: ids, tags, updatedAt: input.now },
    artists: ids
      .filter((id) => !input.existingArtistIds.has(id))
      .map((id) => ({
        providerId: input.providerId,
        artistId: id,
        artistName: main?.name ?? id,
        tags,
        updatedAt: input.now,
      })),
    track: null,
  };
}
