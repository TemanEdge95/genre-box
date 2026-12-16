import type { GenreSuggestion } from "../genres/types";
import type { ArtistRef, LibraryItem } from "../library/types";
import type { ArtistTagRecord, GroupTagRecord, TrackTagRecord } from "../memory/types";
import { sameTags, uniqueTags, type Tag } from "./normalize";

export type { ArtistTagRecord, GroupTagRecord, TrackTagRecord };

export type Resolution =
  | { status: "ready"; tags: Tag[]; reason: "group" | "artists" | "track" }
  | { status: "ask"; suggestions: Tag[] };

function artistIdsOf(artists: readonly ArtistRef[]): string[] {
  return [...new Set(artists.map((artist) => artist.id).filter(Boolean))].sort();
}

export function rankSuggestions(input: {
  artists: readonly ArtistRef[];
  saved: readonly ArtistTagRecord[];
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
  const extra = ranked.filter((entry) => !entry[1].saved).slice(0, 8).map(([tag]) => tag);
  return [...saved, ...extra];
}

export function resolveItem(input: {
  item: LibraryItem;
  group: GroupTagRecord | null;
  savedArtists: ArtistTagRecord[];
  track: TrackTagRecord | null;
  genreByArtistId: ReadonlyMap<string, GenreSuggestion[]>;
}): Resolution {
  const artistIds = artistIdsOf(input.item.artists);
  if (artistIds.length === 0) {
    if (input.track && input.track.tags.length > 0) {
      return { status: "ready", tags: uniqueTags(input.track.tags), reason: "track" };
    }
    return { status: "ask", suggestions: [] };
  }
  if (input.group && input.group.tags.length > 0 && sameTags(input.group.artistIds, artistIds)) {
    return { status: "ready", tags: uniqueTags(input.group.tags), reason: "group" };
  }
  const savedById = new Map(
    input.savedArtists.filter((record) => record.tags.length > 0).map((record) => [record.artistId, record]),
  );
  if (artistIds.every((id) => savedById.has(id))) {
    const sets = artistIds.map((id) => uniqueTags(savedById.get(id)!.tags));
    if (sets.every((set) => sameTags(set, sets[0] ?? []))) {
      return { status: "ready", tags: sets[0] ?? [], reason: "artists" };
    }
  }
  return {
    status: "ask",
    suggestions: rankSuggestions({
      artists: input.item.artists,
      saved: [...savedById.values()],
      genreByArtistId: input.genreByArtistId,
    }),
  };
}

export function recordsForChoice(input: {
  providerId: string;
  trackId: string;
  artists: ArtistRef[];
  existingArtistIds: ReadonlySet<string>;
  tags: Tag[];
  now: string;
}): {
  group: GroupTagRecord | null;
  artists: ArtistTagRecord[];
  track: TrackTagRecord | null;
} {
  const tags = uniqueTags(input.tags);
  const ids = artistIdsOf(input.artists);
  if (ids.length === 0) {
    return {
      group: null,
      artists: [],
      track: { providerId: input.providerId, trackId: input.trackId, tags, updatedAt: input.now },
    };
  }
  const names = new Map(input.artists.map((artist) => [artist.id, artist.name]));
  return {
    group: { providerId: input.providerId, artistIds: ids, tags, updatedAt: input.now },
    artists: ids
      .filter((id) => !input.existingArtistIds.has(id))
      .map((id) => ({
        providerId: input.providerId,
        artistId: id,
        artistName: names.get(id) ?? id,
        tags,
        updatedAt: input.now,
      })),
    track: null,
  };
}
