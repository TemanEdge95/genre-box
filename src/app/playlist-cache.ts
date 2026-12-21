import type { LibraryItem, PlaylistSummary } from "../library/types";
import { PLAYLIST_CACHE_KEY, PLAYLIST_ITEMS_KEY } from "../preferences/keys";
import { userPlaylists } from "../library/userPlaylists";

export interface CachedPlaylistItems {
  revision: string;
  items: LibraryItem[];
}

export function readPlaylistCache(storage: Storage): PlaylistSummary[] | null {
  try {
    const value = JSON.parse(storage.getItem(PLAYLIST_CACHE_KEY) ?? "null") as unknown;
    if (!Array.isArray(value) || value.length === 0) return null;
    const kept = userPlaylists(value as PlaylistSummary[]);
    return kept.length > 0 ? kept : null;
  } catch {
    return null;
  }
}

export function writePlaylistCache(storage: Storage, playlists: PlaylistSummary[]): void {
  try {
    storage.setItem(PLAYLIST_CACHE_KEY, JSON.stringify(playlists));
  } catch {
    // The cache is only a convenience.
  }
}

export function readItemCache(storage: Storage): Record<string, CachedPlaylistItems> {
  try {
    const value = JSON.parse(storage.getItem(PLAYLIST_ITEMS_KEY) ?? "null") as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const kept: Record<string, CachedPlaylistItems> = {};
    for (const [id, entry] of Object.entries(value as Record<string, CachedPlaylistItems>)) {
      if (!entry || typeof entry.revision !== "string" || !Array.isArray(entry.items)) continue;
      kept[id] = { revision: entry.revision, items: entry.items };
    }
    return kept;
  } catch {
    return {};
  }
}

export function writeItemCache(storage: Storage, cache: Record<string, CachedPlaylistItems>): void {
  try {
    storage.setItem(PLAYLIST_ITEMS_KEY, JSON.stringify(cache));
  } catch {
    // The cache is only a convenience.
  }
}

export function rememberPlaylistItems(storage: Storage, playlistId: string, revision: string | undefined, items: LibraryItem[]): void {
  if (!revision) return;
  const cache = readItemCache(storage);
  cache[playlistId] = { revision, items };
  writeItemCache(storage, cache);
}

export function forgetPlaylistItems(storage: Storage, playlistIds?: readonly string[]): void {
  if (!playlistIds) {
    storage.removeItem(PLAYLIST_ITEMS_KEY);
    return;
  }
  const cache = readItemCache(storage);
  for (const id of playlistIds) delete cache[id];
  writeItemCache(storage, cache);
}

export function cachedItemsFor(storage: Storage, playlist: PlaylistSummary): LibraryItem[] | null {
  if (!playlist.revision) return null;
  const saved = readItemCache(storage)[playlist.id];
  if (!saved || saved.revision !== playlist.revision) return null;
  return saved.items;
}

export function dropChangedPlaylistItems(storage: Storage, playlists: readonly PlaylistSummary[]): void {
  const cache = readItemCache(storage);
  const revisions = new Map(playlists.map((playlist) => [playlist.id, playlist.revision]));
  let changed = false;
  for (const [id, saved] of Object.entries(cache)) {
    if (revisions.get(id) !== saved.revision) {
      delete cache[id];
      changed = true;
    }
  }
  if (changed) writeItemCache(storage, cache);
}
