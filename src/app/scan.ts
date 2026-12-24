import type { GenreSource, GenreSuggestion } from "../genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../library/types";
import type { ArtistSourceRecord, TagMemory } from "../memory/types";
import { buildPlan, destinationCandidates, type ItemDecision, type Plan } from "../plan/build";
import { tagsByArtist } from "../plan/presence";
import { readTrackIds, type KnownPlaylists } from "../plan/read";
import { heldMarksFrom, isHeldTrack, playlistsWithExcludedTags } from "../compare/held";
import { text } from "../text";
import type { Tag } from "../tags/normalize";
import { isAbortError, throwIfAborted } from "./abort";
import { artistIdsOf, mainArtistOf, resolveItem } from "../tags/resolve";

export interface ScanContext {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: Map<string, Set<string>>;
}

function openChoice() {
  return { group: null, savedArtists: [], track: null };
}

export async function scanPlaylist(input: {
  provider: LibraryProvider;
  genres: GenreSource;
  memory: TagMemory;
  sourcePlaylistId: string;
  /** What an earlier scan read. Playlists that have not changed since are not read again. */
  known?: KnownPlaylists;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  excluded?: readonly Tag[];
}): Promise<ScanContext> {
  const report = input.onProgress ?? (() => {});
  throwIfAborted(input.signal);
  report(text.status.readingSource);
  const items = await input.provider.getItems(input.sourcePlaylistId);
  report(text.progress.loadingYourPlaylists);
  const playlists = await input.provider.listPlaylists();
  const tagsOf = input.provider.tagging.tagsOf;
  const excluded = input.excluded ?? [];
  const writable = destinationCandidates(playlists, input.sourcePlaylistId, tagsOf, excluded);
  const trackIdsByPlaylist = await readTrackIds({
    provider: input.provider,
    playlists: writable,
    known: input.known,
    signal: input.signal,
    onProgress: (index, total, playlist) => report(text.progress.readingPlaylists(index, total, playlist.name)),
  });
  const excludedPlaylists = playlistsWithExcludedTags(playlists, tagsOf, excluded, input.sourcePlaylistId);
  const excludedItems = new Map<string, LibraryItem[]>();
  for (const playlist of excludedPlaylists) {
    throwIfAborted(input.signal);
    excludedItems.set(playlist.id, await input.provider.getItems(playlist.id));
  }
  const heldMarks = heldMarksFrom(excludedItems);
  // Playlist tags are collected here. A tag is used on its own only when the saved genre list also has it.
  const playlistTagsByArtistId = tagsByArtist({ playlists: writable, marks: trackIdsByPlaylist, tagsOf });
  const savedSources = new Map<string, ArtistSourceRecord>();
  for (const item of items) {
    const artist = mainArtistOf(item.artists);
    if (!artist || savedSources.has(artist.id)) continue;
    const record = await input.memory.getArtistSource(input.provider.id, artist.id);
    if (!record) continue;
    savedSources.set(artist.id, record);
  }
  report(text.progress.checkingSavedTags);
  const missing = new Map<string, string>();
  for (const item of items) {
    if (item.kind !== "track") continue;
    const preview = resolveItem({
      ...openChoice(),
      item,
      genreByArtistId: new Map(
        artistIdsOf(item.artists).map((artistId) => [artistId, savedSources.get(artistId)?.sourceTags ?? []]),
      ),
      playlistTagsByArtistId,
      excluded,
    });
    if (preview.status === "ready") continue;
    const artist = mainArtistOf(item.artists);
    if (!artist || savedSources.has(artist.id) || missing.has(artist.id)) continue;
    missing.set(artist.id, artist.name);
  }
  let lookupFailed = 0;
  if (input.genres.isConfigured() && missing.size > 0) {
    const byName = new Map<string, GenreSuggestion[] | null>();
    const names = [...new Set(missing.values())];
    for (const [index, name] of names.entries()) {
      throwIfAborted(input.signal);
      report(text.progress.lookingUpGenres(index + 1, names.length, name));
      try {
        byName.set(name, await input.genres.getArtistTags(name));
      } catch (error) {
        if (isAbortError(error)) throw error;
        byName.set(name, null);
        lookupFailed += 1;
      }
    }
    const now = new Date().toISOString();
    for (const [artistId, artistName] of missing) {
      const lookedUp = byName.get(artistName);
      if (!lookedUp) continue;
      const record: ArtistSourceRecord = {
        providerId: input.provider.id,
        artistId,
        artistName,
        playlistTags: playlistTagsByArtistId.get(artistId) ?? [],
        sourceTags: lookedUp,
        updatedAt: now,
      };
      await input.memory.saveArtistSource(record);
      savedSources.set(artistId, record);
    }
  }
  const entries: Array<{ item: LibraryItem; decision: ItemDecision }> = [];
  for (const item of items) {
    throwIfAborted(input.signal);
    if (item.kind !== "track") {
      entries.push({ item, decision: { status: "skipped", reason: item.kind } });
      continue;
    }
    if (isHeldTrack(heldMarks, item)) {
      entries.push({ item, decision: { status: "skipped", reason: "excluded" } });
      continue;
    }
    const genreByArtistId = new Map<string, GenreSuggestion[]>(
      artistIdsOf(item.artists).map((artistId) => [artistId, savedSources.get(artistId)?.sourceTags ?? []]),
    );
    const resolution = resolveItem({ ...openChoice(), item, genreByArtistId, playlistTagsByArtistId, excluded });
    entries.push({
      item,
      decision:
        resolution.status === "ready"
          ? { status: "ready", tags: resolution.tags }
          : { status: "ask", suggestions: resolution.suggestions },
    });
  }
  report(text.progress.buildingPlan);
  const plan = buildPlan({ sourcePlaylistId: input.sourcePlaylistId, entries, playlists, trackIdsByPlaylist, tagsOf, excluded });
  return {
    plan: lookupFailed > 0 ? { ...plan, lookupFailed } : plan,
    playlists,
    trackIdsByPlaylist,
  };
}
