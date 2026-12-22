import type { CreatePlaylistInput, LibraryItem, LibraryProvider, PlaylistSummary } from "../library/types";
import { text } from "../text";
import { cachedItemsFor, readPlaylistCache } from "./playlist-cache";

/** The saved playlist list or a playlist's tracks are missing, so a quota-time job cannot finish. */
export class SavedCopyIncompleteError extends Error {
  constructor() {
    super(text.library.savedCopyIncomplete);
    this.name = "SavedCopyIncompleteError";
  }
}

function incomplete(): never {
  throw new SavedCopyIncompleteError();
}

/** Serves only the playlists and tracks already saved on this device. Never calls the live library. */
export function savedLibrary(library: LibraryProvider, storage: Storage): LibraryProvider {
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
      const saved = readPlaylistCache(storage);
      if (!saved) incomplete();
      return saved;
    },
    async getItems(playlistId: string) {
      const playlist = playlistOf(playlistId);
      if (!playlist) incomplete();
      const items = cachedItemsFor(storage, playlist);
      if (!items) incomplete();
      return items;
    },
    async createPlaylist(_input: CreatePlaylistInput) {
      incomplete();
    },
    async addTracks(_playlistId: string, _trackIds: string[]) {
      incomplete();
    },
    async removeTracks(_playlistId: string, _trackIds: string[]) {
      incomplete();
    },
  };
}
