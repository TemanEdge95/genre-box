import type { LibraryItem, PlaylistSummary } from "../library/types";
import { parseDescriptionTags, playlistNameFromTag, type Tag } from "../tags/normalize";

export type ItemDecision =
  | { status: "skipped"; reason: "episode" | "local" }
  | { status: "ask"; suggestions: Tag[] }
  | { status: "ready"; tags: Tag[] };

export interface ExistingDestination {
  kind: "existing";
  playlistId: string;
  name: string;
  alreadyPresent: boolean;
}

export interface CreateDestination {
  kind: "create";
  tag: Tag;
  name: string;
}

export type RowDestination = ExistingDestination | CreateDestination;

export interface PlanRow {
  key: string;
  item: LibraryItem;
  state: "ready" | "ask" | "skipped";
  skipReason?: "episode" | "local";
  tags: Tag[];
  suggestions: Tag[];
  destinations: RowDestination[];
}

export interface PlannedCreate {
  tag: Tag;
  name: string;
  description: Tag;
  isPublic: false;
}

export interface Plan {
  sourcePlaylistId: string;
  rows: PlanRow[];
  creates: PlannedCreate[];
}

export function buildPlan(input: {
  sourcePlaylistId: string;
  entries: Array<{ item: LibraryItem; decision: ItemDecision }>;
  playlists: PlaylistSummary[];
  trackIdsByPlaylist: ReadonlyMap<string, ReadonlySet<string>>;
  createNames?: ReadonlyMap<string, string>;
}): Plan {
  const byTag = new Map<string, PlaylistSummary[]>();
  for (const playlist of input.playlists) {
    if (!playlist.canAddTracks || playlist.id === input.sourcePlaylistId) continue;
    for (const tag of parseDescriptionTags(playlist.description)) {
      const list = byTag.get(tag) ?? [];
      list.push(playlist);
      byTag.set(tag, list);
    }
  }
  const creates: PlannedCreate[] = [];
  const seenCreates = new Set<string>();
  const rows = input.entries.map((entry, index) => {
    const key = entry.item.id || `${entry.item.kind}:${index}`;
    if (entry.decision.status === "skipped") {
      return {
        key,
        item: entry.item,
        state: "skipped" as const,
        skipReason: entry.decision.reason,
        tags: [],
        suggestions: [],
        destinations: [],
      };
    }
    const tags = entry.decision.status === "ready" ? entry.decision.tags : [];
    const suggestions = entry.decision.status === "ask" ? entry.decision.suggestions : [];
    const destinations: RowDestination[] = [];
    const seenPlaylists = new Set<string>();
    for (const tag of tags) {
      const matches = byTag.get(tag) ?? [];
      if (matches.length === 0) {
        const name = input.createNames?.get(tag) || playlistNameFromTag(tag);
        if (!seenCreates.has(tag)) {
          seenCreates.add(tag);
          creates.push({ tag, name, description: tag, isPublic: false });
        }
        destinations.push({ kind: "create", tag, name });
      } else {
        for (const playlist of matches) {
          if (seenPlaylists.has(playlist.id)) continue;
          seenPlaylists.add(playlist.id);
          destinations.push({
            kind: "existing",
            playlistId: playlist.id,
            name: playlist.name,
            alreadyPresent: input.trackIdsByPlaylist.get(playlist.id)?.has(entry.item.id) ?? false,
          });
        }
      }
    }
    return {
      key,
      item: entry.item,
      state: entry.decision.status === "ask" && tags.length === 0 ? ("ask" as const) : ("ready" as const),
      tags,
      suggestions,
      destinations,
    };
  });
  return { sourcePlaylistId: input.sourcePlaylistId, rows, creates };
}

export function destinationSignature(plan: Plan): string {
  const playlists = new Set<string>();
  for (const row of plan.rows) {
    for (const destination of row.destinations) {
      if (destination.kind === "existing") playlists.add(destination.playlistId);
    }
  }
  return JSON.stringify({
    creates: plan.creates.map((create) => create.tag).sort(),
    playlists: [...playlists].sort(),
  });
}

export function nothingToWrite(plan: Plan): boolean {
  const music = plan.rows.filter((row) => row.state !== "skipped");
  const hasAdd = music.some((row) =>
    row.destinations.some((destination) => destination.kind === "existing" && !destination.alreadyPresent),
  );
  return music.length > 0 && music.every((row) => row.tags.length > 0) && plan.creates.length === 0 && !hasAdd;
}

export function confirmCount(plan: Plan): number {
  const ids = new Set<string>();
  for (const row of plan.rows) {
    for (const destination of row.destinations) {
      if (destination.kind === "existing" && !destination.alreadyPresent) ids.add(destination.playlistId);
    }
  }
  return ids.size + plan.creates.length;
}

export function decisionsFromPlan(plan: Plan): Array<{ item: LibraryItem; decision: ItemDecision }> {
  return plan.rows.map((row) => {
    if (row.state === "skipped") {
      return { item: row.item, decision: { status: "skipped", reason: row.skipReason ?? "local" } };
    }
    if (row.tags.length === 0) return { item: row.item, decision: { status: "ask", suggestions: row.suggestions } };
    return { item: row.item, decision: { status: "ready", tags: row.tags } };
  });
}
