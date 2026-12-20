import { throwIfAborted } from "../app/abort";
import type { LibraryProvider, PlaylistSummary } from "../library/types";
import { hasFingerprints, presenceMarks } from "./presence";

/** What an earlier read found, so a playlist that has not changed need not be read again. */
export interface KnownPlaylists {
  playlists: readonly PlaylistSummary[];
  trackIdsByPlaylist: ReadonlyMap<string, ReadonlySet<string>>;
}

/**
 * Reads what each playlist holds, as the marks of `presenceMarks`. A playlist whose revision
 * matches what was read before is taken from `known` without asking the library.
 */
export async function readTrackIds(input: {
  provider: LibraryProvider;
  playlists: readonly PlaylistSummary[];
  known?: KnownPlaylists;
  onProgress: (index: number, total: number, playlist: PlaylistSummary) => void;
  signal?: AbortSignal;
}): Promise<Map<string, Set<string>>> {
  const before = new Map((input.known?.playlists ?? []).map((playlist) => [playlist.id, playlist]));
  const result = new Map<string, Set<string>>();
  for (const [index, playlist] of input.playlists.entries()) {
    throwIfAborted(input.signal);
    const earlier = before.get(playlist.id);
    const saved = input.known?.trackIdsByPlaylist.get(playlist.id);
    if (saved && hasFingerprints(saved) && earlier?.revision && earlier.revision === playlist.revision) {
      result.set(playlist.id, new Set(saved));
      continue;
    }
    input.onProgress(index + 1, input.playlists.length, playlist);
    result.set(playlist.id, presenceMarks(await input.provider.getItems(playlist.id)));
  }
  return result;
}
