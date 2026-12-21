import type { CreatePlaylistInput, LibraryItem, LibraryProvider, PlaylistSummary } from "../library/types";
import {
  cachedItemsFor,
  forgetPlaylistItems,
  readPlaylistCache,
  rememberPlaylistItems,
  writePlaylistCache,
} from "./playlist-cache";

/** Serves saved playlists and tracks when light loads are on, and asks the library only when needed. */
export function cachedLibrary(library: LibraryProvider, storage: Storage, light: () => boolean): LibraryProvider {
  function playlistOf(id: string): PlaylistSummary | undefined {
    return readPlaylistCache(storage)?.find((playlist) => playlist.id === id);
  }

  return {
    get id() {
      return library.id;
    },
    get label() {
      return library.label;
    },
    get tagging() {
      return library.tagging;
    },
    get brand() {
      return library.brand;
    },
    getAccount: () => library.getAccount(),
    checkQuota: () => library.checkQuota(),
    connect: () => library.connect(),
    disconnect: () => library.disconnect(),
    async listPlaylists() {
      if (light()) {
        const saved = readPlaylistCache(storage);
        if (saved) return saved;
      }
      const fresh = await library.listPlaylists();
      writePlaylistCache(storage, fresh);
      return fresh;
    },
    async getItems(playlistId: string) {
      if (light()) {
        const playlist = playlistOf(playlistId);
        if (playlist) {
          const saved = cachedItemsFor(storage, playlist);
          if (saved) return saved;
        }
      }
      const items = await library.getItems(playlistId);
      if (light()) rememberPlaylistItems(storage, playlistId, playlistOf(playlistId)?.revision, items);
      return items;
    },
    async createPlaylist(input: CreatePlaylistInput) {
      const created = await library.createPlaylist(input);
      if (light()) {
        const saved = readPlaylistCache(storage) ?? [];
        writePlaylistCache(storage, [...saved.filter((playlist) => playlist.id !== created.id), created]);
      }
      return created;
    },
    async addTracks(playlistId: string, trackIds: string[]) {
      await library.addTracks(playlistId, trackIds);
      if (light()) forgetPlaylistItems(storage, [playlistId]);
    },
    async removeTracks(playlistId: string, trackIds: string[]) {
      await library.removeTracks(playlistId, trackIds);
      if (light()) forgetPlaylistItems(storage, [playlistId]);
    },
  };
}

export function itemsByPlaylist(storage: Storage, playlists: readonly PlaylistSummary[]): Map<string, LibraryItem[]> {
  const items = new Map<string, LibraryItem[]>();
  for (const playlist of playlists) {
    const saved = cachedItemsFor(storage, playlist);
    if (saved) items.set(playlist.id, saved);
  }
  return items;
}
