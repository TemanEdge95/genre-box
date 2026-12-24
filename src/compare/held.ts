import type { LibraryItem, PlaylistSummary } from "../library/types";
import { isPresent, presenceMarks } from "../plan/presence";
import type { Tag } from "../tags/normalize";

/** Playlists whose description carries at least one excluded tag. The source playlist is left out. */
export function playlistsWithExcludedTags(
  playlists: readonly PlaylistSummary[],
  tagsOf: (playlist: PlaylistSummary) => readonly Tag[],
  excluded: readonly Tag[],
  sourcePlaylistId?: string,
): PlaylistSummary[] {
  const banned = new Set(excluded);
  return playlists.filter((playlist) => {
    if (sourcePlaylistId && playlist.id === sourcePlaylistId) return false;
    return tagsOf(playlist).some((tag) => banned.has(tag));
  });
}

/** Presence marks from every excluded playlist, so a held track can be found by id or fingerprint. */
export function heldMarksFrom(itemsByPlaylist: ReadonlyMap<string, readonly LibraryItem[]>): Set<string> {
  const marks = new Set<string>();
  for (const items of itemsByPlaylist.values()) {
    for (const mark of presenceMarks(items)) marks.add(mark);
  }
  return marks;
}

export function isHeldTrack(marks: ReadonlySet<string>, item: LibraryItem): boolean {
  return isPresent(marks, item);
}

export function heldTrackIds(items: readonly LibraryItem[], marks: ReadonlySet<string>): Set<string> {
  return new Set(items.filter((item) => item.id && isHeldTrack(marks, item)).map((item) => item.id));
}

export function withHeldTracks<T extends { sides: Array<{ tracks: Array<{ id: string; name: string }> }> }>(
  groups: readonly T[],
  held: ReadonlySet<string>,
): Array<T & { heldTracks: Array<{ id: string; name: string }> }> {
  return groups.map((group) => {
    const seen = new Map<string, { id: string; name: string }>();
    for (const side of group.sides) {
      for (const track of side.tracks) {
        if (held.has(track.id) && !seen.has(track.id)) seen.set(track.id, track);
      }
    }
    return { ...group, heldTracks: [...seen.values()] };
  });
}
