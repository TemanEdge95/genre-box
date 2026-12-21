import type { LibraryItem, PlaylistSummary } from "../library/types";
import { isUserPlaylist } from "../library/userPlaylists";
import type { Tag } from "../tags/normalize";
import { mainArtistOf } from "../tags/resolve";

export interface CompareTrack {
  id: string;
  name: string;
}

export interface CompareSide {
  playlistId: string;
  playlistName: string;
  tracks: CompareTrack[];
}

/** An artist whose tracks show up in more than one playlist being compared. */
export interface CompareGroup {
  artistId: string;
  artistName: string;
  sides: CompareSide[];
}

/** A playlist id to keep, a create key, or `"skip"` when the artist should be left alone. */
export type ArtistChoice = string | "skip";

/** A playlist the user asked to create during this compare. */
export interface CompareCreate {
  key: string;
  name: string;
  tags: Tag[];
}

export interface CompareReview {
  groups: CompareGroup[];
  choices: Record<string, ArtistChoice>;
  creates?: CompareCreate[];
  playlistNames?: string[];
}

export function samePlaylistName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/** Editable tagged playlists whose tags are not on the exclude list. */
export function playlistsToCompare(
  playlists: readonly PlaylistSummary[],
  tagsOf: (playlist: PlaylistSummary) => readonly Tag[],
  excluded: readonly Tag[],
): PlaylistSummary[] {
  const banned = new Set(excluded);
  return playlists.filter((playlist) => {
    const tags = tagsOf(playlist);
    return isUserPlaylist(playlist) && playlist.canAddTracks && tags.length > 0 && !tags.some((tag) => banned.has(tag));
  });
}

/**
 * One group per main artist who has an ordinary track in at least two of the playlists.
 * A track counts for its first credited artist. Episodes and local files do not count.
 */
export function findDuplicates(
  playlists: readonly PlaylistSummary[],
  itemsByPlaylist: ReadonlyMap<string, readonly LibraryItem[]>,
): CompareGroup[] {
  const names = new Map(playlists.map((playlist) => [playlist.id, playlist.name]));
  const byArtist = new Map<string, { name: string; sides: Map<string, Map<string, CompareTrack>> }>();
  for (const playlist of playlists) {
    for (const item of itemsByPlaylist.get(playlist.id) ?? []) {
      if (item.kind !== "track" || !item.id) continue;
      const artist = mainArtistOf(item.artists);
      if (!artist) continue;
      const artistEntry = byArtist.get(artist.id) ?? { name: artist.name, sides: new Map() };
      byArtist.set(artist.id, artistEntry);
      const tracks = artistEntry.sides.get(playlist.id) ?? new Map<string, CompareTrack>();
      artistEntry.sides.set(playlist.id, tracks);
      if (!tracks.has(item.id)) tracks.set(item.id, { id: item.id, name: item.name });
    }
  }
  const groups: CompareGroup[] = [];
  for (const [artistId, entry] of byArtist) {
    if (entry.sides.size < 2) continue;
    groups.push({
      artistId,
      artistName: entry.name,
      sides: [...entry.sides]
        .map(([playlistId, tracks]) => ({
          playlistId,
          playlistName: names.get(playlistId) ?? playlistId,
          tracks: [...tracks.values()].sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id)),
        }))
        .sort((left, right) => left.playlistName.localeCompare(right.playlistName) || left.playlistId.localeCompare(right.playlistId)),
    });
  }
  return groups.sort((left, right) => left.artistName.localeCompare(right.artistName) || left.artistId.localeCompare(right.artistId));
}
