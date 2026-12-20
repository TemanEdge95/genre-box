import type { PlaylistSummary } from "./types";

/** Liked Songs stays available as a source. Other playlists stay only when the user made them. */
export function isUserPlaylist(playlist: PlaylistSummary): boolean {
  if (playlist.id === "saved-tracks") return true;
  if (typeof playlist.owned === "boolean") return playlist.owned;
  return playlist.canAddTracks;
}

export function userPlaylists(playlists: readonly PlaylistSummary[]): PlaylistSummary[] {
  return playlists.filter(isUserPlaylist);
}
