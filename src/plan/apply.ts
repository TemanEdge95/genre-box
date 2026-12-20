import { throwIfAborted } from "../app/abort";
import { LibraryQuotaError, type LibraryItem, type LibraryProvider } from "../library/types";
import { text } from "../text";
import { identity, isPresent, presenceMarks } from "./presence";
import type { Plan } from "./build";

export interface ApplyResult {
  created: Array<{ key: string; tags: string[]; playlistId: string; name: string }>;
  added: Array<{ playlistId: string; trackIds: string[] }>;
  alreadyPresent: Array<{ playlistId: string; trackIds: string[] }>;
  failed: Array<{ key?: string; playlistId?: string; trackIds: string[]; message: string }>;
}

function idsForCreate(plan: Plan, key: string): string[] {
  return plan.rows
    .filter((row) => row.destinations.some((destination) => destination.kind === "create" && destination.key === key))
    .map((row) => row.item.id)
    .filter(Boolean);
}

export async function applyPlan(
  provider: LibraryProvider,
  plan: Plan,
  onProgress: (message: string) => void = () => {},
  signal?: AbortSignal,
): Promise<ApplyResult> {
  const result: ApplyResult = { created: [], added: [], alreadyPresent: [], failed: [] };
  const createdByKey = new Map<string, string>();
  for (const [index, create] of plan.creates.entries()) {
    throwIfAborted(signal);
    onProgress(text.progress.creatingPlaylists(index + 1, plan.creates.length, create.name));
    try {
      const playlist = await provider.createPlaylist(
        provider.tagging.newPlaylist({ name: create.name, tags: create.tags }),
      );
      createdByKey.set(create.key, playlist.id);
      result.created.push({ key: create.key, tags: create.tags, playlistId: playlist.id, name: playlist.name });
    } catch (error) {
      if (error instanceof LibraryQuotaError) throw error;
      result.failed.push({
        key: create.key,
        trackIds: idsForCreate(plan, create.key),
        message: error instanceof Error ? error.message : text.errors.createFailed,
      });
    }
  }
  const adds = new Map<string, Set<string>>();
  const claims = new Map<string, Set<string>>();
  const skip = (playlistId: string, trackId: string) => {
    const existing = result.alreadyPresent.find((entry) => entry.playlistId === playlistId);
    if (existing) existing.trackIds.push(trackId);
    else result.alreadyPresent.push({ playlistId, trackIds: [trackId] });
  };
  /** Adds the track unless the playlist is about to get a track with the same metadata. */
  const add = (playlistId: string, item: LibraryItem) => {
    const claimed = claims.get(playlistId) ?? new Set<string>();
    claims.set(playlistId, claimed);
    if (claimed.has(identity(item))) {
      skip(playlistId, item.id);
      return;
    }
    claimed.add(identity(item));
    const set = adds.get(playlistId) ?? new Set<string>();
    set.add(item.id);
    adds.set(playlistId, set);
  };
  for (const row of plan.rows) {
    if (!row.item.id || row.state === "skipped") continue;
    for (const destination of row.destinations) {
      if (destination.kind === "existing") {
        if (destination.playlistId === plan.sourcePlaylistId) continue;
        if (destination.alreadyPresent) skip(destination.playlistId, row.item.id);
        else add(destination.playlistId, row.item);
      } else {
        const playlistId = createdByKey.get(destination.key);
        if (!playlistId || playlistId === plan.sourcePlaylistId) continue;
        add(playlistId, row.item);
      }
    }
  }
  const additions = [...adds].filter(([playlistId]) => playlistId !== plan.sourcePlaylistId);
  const itemById = new Map(plan.rows.map((row) => [row.item.id, row.item]));
  for (const [index, [playlistId, ids]] of additions.entries()) {
    throwIfAborted(signal);
    onProgress(text.progress.addingTracks(index + 1, additions.length));
    let present: Set<string>;
    try {
      present = presenceMarks(await provider.getItems(playlistId));
    } catch (error) {
      if (error instanceof LibraryQuotaError) throw error;
      result.failed.push({
        playlistId,
        trackIds: [...ids],
        message: error instanceof Error ? error.message : text.errors.addFailed,
      });
      continue;
    }
    // A track that is already in the playlist, by id or by the same release, is not added again.
    const trackIds = [...ids].filter((id) => {
      const item = itemById.get(id);
      const there = item ? isPresent(present, item) : present.has(id);
      if (!there) return true;
      skip(playlistId, id);
      return false;
    });
    if (trackIds.length === 0) continue;
    try {
      await provider.addTracks(playlistId, trackIds);
      result.added.push({ playlistId, trackIds });
    } catch (error) {
      if (error instanceof LibraryQuotaError) throw error;
      result.failed.push({
        playlistId,
        trackIds,
        message: error instanceof Error ? error.message : text.errors.addFailed,
      });
    }
  }
  return result;
}

/** Writes the plan. A library error is left for the caller to show. */
export async function confirmAndApply(input: {
  provider: LibraryProvider;
  plan: Plan;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
}): Promise<{ status: "applied"; result: ApplyResult }> {
  const report = input.onProgress ?? (() => {});
  throwIfAborted(input.signal);
  return { status: "applied", result: await applyPlan(input.provider, input.plan, report, input.signal) };
}

export async function retryFailed(input: {
  provider: LibraryProvider;
  plan: Plan;
  failed: ApplyResult["failed"];
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
}): Promise<ApplyResult> {
  const report = input.onProgress ?? (() => {});
  const failedKeys = new Set(input.failed.filter((failure) => failure.key && !failure.playlistId).map((failure) => failure.key!));
  const narrowed: Plan = {
    ...input.plan,
    creates: input.plan.creates.filter((create) => failedKeys.has(create.key)),
    rows: input.plan.rows.map((row) => ({
      ...row,
      destinations: row.destinations.filter((destination) => destination.kind === "create" && failedKeys.has(destination.key)),
    })),
  };
  const created = await applyPlan(input.provider, narrowed, report, input.signal);
  const retries = input.failed.filter((failure) => failure.playlistId);
  const rowItems = new Map(input.plan.rows.map((row) => [row.item.id, row.item]));
  for (const [index, failure] of retries.entries()) {
    if (!failure.playlistId) continue;
    throwIfAborted(input.signal);
    report(text.progress.retryingFailedAdds(index + 1, retries.length));
    const present = presenceMarks(await input.provider.getItems(failure.playlistId));
    const trackIds = failure.trackIds.filter((id) => {
      const item = rowItems.get(id);
      return item ? !isPresent(present, item) : !present.has(id);
    });
    if (trackIds.length === 0 || failure.playlistId === input.plan.sourcePlaylistId) continue;
    try {
      await input.provider.addTracks(failure.playlistId, trackIds);
      created.added.push({ playlistId: failure.playlistId, trackIds });
    } catch (error) {
      if (error instanceof LibraryQuotaError) throw error;
      created.failed.push({
        playlistId: failure.playlistId,
        trackIds,
        message: error instanceof Error ? error.message : text.errors.addFailed,
      });
    }
  }
  return created;
}
