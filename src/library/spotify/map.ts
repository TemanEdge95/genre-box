import type { LibraryItem, PlaylistSummary } from "../types";

export function mapPlaylist(raw: unknown, currentUserId: string): PlaylistSummary {
  const playlist = raw as {
    id: string;
    name: string;
    description?: string | null;
    items?: { total?: number };
    tracks?: { total?: number };
    owner?: { id?: string };
    collaborative?: boolean;
    snapshot_id?: string;
    images?: unknown;
  };
  const imageUrl = coverUrl(playlist.images);
  return {
    id: playlist.id,
    name: playlist.name,
    description: playlist.description ?? "",
    trackCount: playlist.items?.total ?? playlist.tracks?.total ?? null,
    canAddTracks: playlist.owner?.id === currentUserId || playlist.collaborative === true,
    owned: playlist.owner?.id === currentUserId,
    ...(imageUrl ? { imageUrl } : {}),
    ...(typeof playlist.snapshot_id === "string" && playlist.snapshot_id ? { revision: playlist.snapshot_id } : {}),
  };
}

export function mapItem(raw: unknown): LibraryItem | null {
  const container = raw as { item?: unknown; track?: unknown };
  const nested = container.item ?? (typeof container.track === "object" ? container.track : undefined);
  const track = (nested ?? raw) as {
    id?: string | null;
    name?: string;
    type?: string;
    is_local?: boolean;
    artists?: Array<{ id?: string; name?: string }>;
    album?: { id?: string; name?: string } | null;
    duration_ms?: number;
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
    ...(typeof track.album?.name === "string" && track.album.name ? { album: track.album.name } : {}),
    ...(typeof track.album?.id === "string" && track.album.id ? { albumId: track.album.id } : {}),
    ...(typeof track.duration_ms === "number" && track.duration_ms > 0 ? { durationMs: track.duration_ms } : {}),
  };
}

/** The smallest cover that is still sharp enough for a grid. A tiny one is used only when it is the only picture. */
function coverUrl(images: unknown): string | undefined {
  if (!Array.isArray(images)) return undefined;
  const usable: { url: string; width: number }[] = [];
  for (const image of images) {
    if (!image || typeof image !== "object" || !("url" in image) || typeof image.url !== "string" || !image.url) continue;
    const width = "width" in image && typeof image.width === "number" ? image.width : 0;
    usable.push({ url: image.url, width });
  }
  const sized = usable.filter((image) => image.width >= 160);
  const pool = sized.length > 0 ? sized : usable;
  return pool.reduce<{ url: string; width: number } | undefined>((best, image) => {
    if (!best) return image;
    if (image.width > 0 && (best.width === 0 || image.width < best.width)) return image;
    return best;
  }, undefined)?.url;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) batches.push(items.slice(index, index + size));
  return batches;
}
