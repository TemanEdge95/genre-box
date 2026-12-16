import type { LibraryItem, PlaylistSummary } from "../types";

export function mapPlaylist(raw: unknown, currentUserId: string): PlaylistSummary {
  const playlist = raw as {
    id: string;
    name: string;
    description?: string | null;
    tracks?: { total?: number };
    owner?: { id?: string };
    collaborative?: boolean;
  };
  return {
    id: playlist.id,
    name: playlist.name,
    description: playlist.description ?? "",
    trackCount: playlist.tracks?.total ?? null,
    canAddTracks: playlist.owner?.id === currentUserId || playlist.collaborative === true,
  };
}

export function mapItem(raw: unknown): LibraryItem | null {
  const container = raw as { track?: unknown };
  const track = (container.track ?? raw) as {
    id?: string | null;
    name?: string;
    type?: string;
    is_local?: boolean;
    artists?: Array<{ id?: string; name?: string }>;
  } | null;
  if (!track) return null;
  const kind = track.is_local ? "local" : track.type === "episode" ? "episode" : "track";
  return {
    id: track.id ?? "",
    name: track.name ?? "",
    kind,
    artists: (track.artists ?? [])
      .filter((artist) => artist.id)
      .map((artist) => ({ id: artist.id!, name: artist.name ?? artist.id! })),
  };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) batches.push(items.slice(index, index + size));
  return batches;
}
