import type { LibraryItem, PlaylistSummary, PlaylistTagging } from "../library/types";
import { isUserPlaylist } from "../library/userPlaylists";
import { playlistNameFromTag, type Tag } from "../tags/normalize";
import { artistIdsOf, type ChoiceScope } from "../tags/resolve";
import { identity, isPresent } from "./presence";

export type ItemDecision =
  | { status: "skipped"; reason: "episode" | "local" | "excluded" }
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
  /** Identifies the planned playlist: its tags, sorted and joined by a space. */
  key: string;
  tags: Tag[];
  name: string;
}

export type RowDestination = ExistingDestination | CreateDestination;

export interface PlanRow {
  key: string;
  item: LibraryItem;
  state: "ready" | "ask" | "skipped";
  skipReason?: "episode" | "local" | "excluded";
  tags: Tag[];
  suggestions: Tag[];
  /**
   * Tags checked on an ask after the main artist was saved. The row stays in ask and these tags
   * are not saved until the user saves this row.
   */
  preselected?: Tag[];
  destinations: RowDestination[];
}

export interface PlannedCreate {
  /** Tags sorted and joined by a space. Stable while the set of tags is the same. */
  key: string;
  tags: Tag[];
  name: string;
}

export function createKey(tags: Tag[]): string {
  return [...tags].sort().join(" ");
}

export interface Plan {
  sourcePlaylistId: string;
  rows: PlanRow[];
  creates: PlannedCreate[];
  /** How many artists the genre source could not answer for, when the scan could not look all of them up. */
  lookupFailed?: number;
}

function withoutExcluded(tags: readonly Tag[], excluded: ReadonlySet<Tag>): Tag[] {
  return tags.filter((tag) => !excluded.has(tag));
}

/** Playlists that can ever receive tracks: writable, not the source, with at least one tag, and none of them excluded. */
export function destinationCandidates(
  playlists: PlaylistSummary[],
  sourcePlaylistId: string,
  tagsOf: TagsOf,
  excluded: readonly Tag[] = [],
): PlaylistSummary[] {
  const banned = new Set(excluded);
  return playlists.filter((playlist) => {
    const tags = tagsOf(playlist);
    return isUserPlaylist(playlist) && playlist.canAddTracks && playlist.id !== sourcePlaylistId && tags.length > 0 && !tags.some((tag) => banned.has(tag));
  });
}

/** Reads the tags of a playlist. Supplied by the library, see `PlaylistTagging`. */
export type TagsOf = PlaylistTagging["tagsOf"];

export function buildPlan(input: {
  sourcePlaylistId: string;
  entries: Array<{ item: LibraryItem; decision: ItemDecision }>;
  playlists: PlaylistSummary[];
  /** What each playlist holds, as marks made by `presenceMarks`. */
  trackIdsByPlaylist: ReadonlyMap<string, ReadonlySet<string>>;
  tagsOf: TagsOf;
  createNames?: ReadonlyMap<string, string>;
  excluded?: readonly Tag[];
}): Plan {
  const banned = new Set(input.excluded ?? []);
  const byTag = new Map<string, PlaylistSummary[]>();
  for (const playlist of input.playlists) {
    if (!isUserPlaylist(playlist) || !playlist.canAddTracks || playlist.id === input.sourcePlaylistId) continue;
    const playlistTags = input.tagsOf(playlist);
    if (playlistTags.some((tag) => banned.has(tag))) continue;
    for (const tag of playlistTags) {
      const list = byTag.get(tag) ?? [];
      list.push(playlist);
      byTag.set(tag, list);
    }
  }
  const claims = new Map<string, Set<string>>();
  const creates: PlannedCreate[] = [];
  const createByTag = new Map<Tag, PlannedCreate>();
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
    const tags = entry.decision.status === "ready" ? withoutExcluded(entry.decision.tags, banned) : [];
    const suggestions = entry.decision.status === "ask" ? withoutExcluded(entry.decision.suggestions, banned) : [];
    const destinations: RowDestination[] = [];
    const seenPlaylists = new Set<string>();
    const seenCreates = new Set<string>();
    const addCreate = (create: PlannedCreate) => {
      if (seenCreates.has(create.key)) return;
      seenCreates.add(create.key);
      destinations.push({ kind: "create", key: create.key, tags: create.tags, name: create.name });
    };
    const fresh: Tag[] = [];
    for (const tag of tags) {
      const matches = byTag.get(tag) ?? [];
      if (matches.length > 0) {
        for (const playlist of matches) {
          if (seenPlaylists.has(playlist.id)) continue;
          seenPlaylists.add(playlist.id);
          // A track is there already when the playlist holds it, or holds one with the same
          // metadata, or an earlier row of this plan is about to put one there.
          const claimed = claims.get(playlist.id) ?? new Set<string>();
          claims.set(playlist.id, claimed);
          const alreadyPresent = isPresent(input.trackIdsByPlaylist.get(playlist.id), entry.item) || claimed.has(identity(entry.item));
          if (!alreadyPresent) claimed.add(identity(entry.item));
          destinations.push({ kind: "existing", playlistId: playlist.id, name: playlist.name, alreadyPresent });
        }
        continue;
      }
      const planned = createByTag.get(tag);
      if (planned) addCreate(planned);
      else fresh.push(tag);
    }
    if (fresh.length > 0) {
      const createKeyValue = createKey(fresh);
      const create: PlannedCreate = {
        key: createKeyValue,
        tags: fresh,
        name: input.createNames?.get(createKeyValue) || fresh.map(playlistNameFromTag).join(", "),
      };
      creates.push(create);
      for (const tag of fresh) createByTag.set(tag, create);
      addCreate(create);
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

/** Tracks by the same main artist share this key. A track without artist ids has none. */
export function artistGroupKey(item: LibraryItem): string | null {
  const ids = artistIdsOf(item.artists);
  return ids.length > 0 ? ids.join("\0") : null;
}

/**
 * The rows one saved choice covers. For `track` that is the row itself. For `artist` it is every
 * music row of the plan by the same main artist, so an album is tagged by one choice. A row that has
 * no artist ids is covered alone.
 */
export function rowsCovered(plan: Plan, row: PlanRow, scope: ChoiceScope): PlanRow[] {
  const key = artistGroupKey(row.item);
  if (scope === "track" || key === null) return [row];
  return plan.rows.filter(
    (candidate) => candidate.state !== "skipped" && candidate.item.kind === "track" && artistGroupKey(candidate.item) === key,
  );
}

export function destinationSignature(plan: Plan): string {
  const playlists = new Set<string>();
  for (const row of plan.rows) {
    for (const destination of row.destinations) {
      if (destination.kind === "existing") playlists.add(destination.playlistId);
    }
  }
  return JSON.stringify({
    creates: plan.creates.map((create) => create.key).sort(),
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
