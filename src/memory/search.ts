import type { Tag } from "../tags/normalize";
import type { MemoryFile } from "./types";

export interface SavedArtistView {
  artistId: string;
  artistName: string;
  playlistTags: Tag[];
  sourceTags: Tag[];
}

function matches(query: string, artist: SavedArtistView): boolean {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (artist.artistName.toLowerCase().includes(needle)) return true;
  return [...artist.playlistTags, ...artist.sourceTags].some((tag) => tag.toLowerCase().includes(needle));
}

/** Artists remembered on this device, with the tags stored from playlists and genre sources. */
export function searchSavedArtists(file: MemoryFile, query: string): SavedArtistView[] {
  return file.artistSources
    .map((record) => ({
      artistId: record.artistId,
      artistName: record.artistName,
      playlistTags: [...record.playlistTags],
      sourceTags: record.sourceTags.map((suggestion) => suggestion.tag),
    }))
    .filter((artist) => matches(query, artist))
    .sort((left, right) => left.artistName.localeCompare(right.artistName) || left.artistId.localeCompare(right.artistId));
}
