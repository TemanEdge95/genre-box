import type { GenreSource, GenreSuggestion } from "../genres/types";
import type { LibraryItem, LibraryProvider, PlaylistSummary } from "../library/types";
import type { TagMemory } from "../memory/types";
import { buildPlan, type ItemDecision, type Plan } from "../plan/build";
import { resolveItem } from "../tags/resolve";

export interface ScanContext {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: Map<string, Set<string>>;
}

async function loadRecords(memory: TagMemory, providerId: string, item: LibraryItem) {
  const artistIds = [...new Set(item.artists.map((artist) => artist.id).filter(Boolean))].sort();
  const savedArtists = [];
  for (const artistId of artistIds) {
    const record = await memory.getArtist(providerId, artistId);
    if (record) savedArtists.push(record);
  }
  return {
    group: artistIds.length > 0 ? await memory.getGroup(providerId, artistIds) : null,
    savedArtists,
    track: artistIds.length === 0 && item.id ? await memory.getTrack(providerId, item.id) : null,
  };
}

export async function scanPlaylist(input: {
  provider: LibraryProvider;
  genres: GenreSource;
  memory: TagMemory;
  sourcePlaylistId: string;
}): Promise<ScanContext> {
  const items = await input.provider.getItems(input.sourcePlaylistId);
  const playlists = await input.provider.listPlaylists();
  const trackIdsByPlaylist = new Map<string, Set<string>>();
  for (const playlist of playlists) {
    if (!playlist.canAddTracks || playlist.id === input.sourcePlaylistId) continue;
    const playlistItems = await input.provider.getItems(playlist.id);
    trackIdsByPlaylist.set(
      playlist.id,
      new Set(playlistItems.filter((item) => item.kind === "track" && item.id).map((item) => item.id)),
    );
  }
  const pending: LibraryItem[] = [];
  const entries: Array<{ item: LibraryItem; decision: ItemDecision }> = [];
  for (const item of items) {
    if (item.kind !== "track") {
      entries.push({ item, decision: { status: "skipped", reason: item.kind } });
      continue;
    }
    const records = await loadRecords(input.memory, input.provider.id, item);
    const resolution = resolveItem({ ...records, item, genreByArtistId: new Map() });
    if (resolution.status === "ready") entries.push({ item, decision: { status: "ready", tags: resolution.tags } });
    else {
      pending.push(item);
      entries.push({ item, decision: { status: "ask", suggestions: [] } });
    }
  }
  const byName = new Map<string, GenreSuggestion[]>();
  if (pending.length > 0 && input.genres.isConfigured()) {
    for (const name of new Set(pending.flatMap((item) => item.artists.map((artist) => artist.name)))) {
      try {
        byName.set(name, await input.genres.getArtistTags(name));
      } catch {
        byName.set(name, []);
      }
    }
  }
  for (const entry of entries) {
    if (!pending.includes(entry.item)) continue;
    const records = await loadRecords(input.memory, input.provider.id, entry.item);
    const genreByArtistId = new Map(entry.item.artists.map((artist) => [artist.id, byName.get(artist.name) ?? []]));
    const resolution = resolveItem({ ...records, item: entry.item, genreByArtistId });
    entry.decision =
      resolution.status === "ready"
        ? { status: "ready", tags: resolution.tags }
        : { status: "ask", suggestions: resolution.suggestions };
  }
  return {
    plan: buildPlan({ sourcePlaylistId: input.sourcePlaylistId, entries, playlists, trackIdsByPlaylist }),
    playlists,
    trackIdsByPlaylist,
  };
}
