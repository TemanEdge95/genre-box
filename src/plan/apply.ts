import { throwIfAborted } from "../app/abort";
import { LibraryQuotaError, type LibraryItem, type LibraryProvider } from "../library/types";
import { text } from "../text";
import { identity, isPresent, presenceMarks } from "./presence";
import type { Plan } from "./build";
import {
  stopFrom,
  writeBatches,
  type ApplyStop,
  type PartStatus,
} from "./progress";

export type { ApplyStop, PartStatus };

export interface ApplyPart {
  id: string;
  action: "create" | "read" | "add";
  status: PartStatus;
  key?: string;
  playlistId?: string;
  name?: string;
  trackIds: string[];
  message?: string;
}

export interface ApplyResult {
  created: Array<{ key: string; tags: string[]; playlistId: string; name: string }>;
  added: Array<{ playlistId: string; trackIds: string[] }>;
  alreadyPresent: Array<{ playlistId: string; trackIds: string[] }>;
  failed: Array<{ key?: string; playlistId?: string; trackIds: string[]; message: string }>;
  parts?: ApplyPart[];
  stopped?: ApplyStop;
}

function idsForCreate(plan: Plan, key: string): string[] {
  return plan.rows
    .filter((row) => row.destinations.some((destination) => destination.kind === "create" && destination.key === key))
    .map((row) => row.item.id)
    .filter(Boolean);
}

function partOf(parts: ApplyPart[], id: string): ApplyPart {
  const existing = parts.find((part) => part.id === id);
  if (existing) return existing;
  const created: ApplyPart = { id, action: "add", status: "pending", trackIds: [] };
  parts.push(created);
  return created;
}

function mark(
  parts: ApplyPart[],
  id: string,
  patch: Partial<ApplyPart> & Pick<ApplyPart, "action" | "status">,
): void {
  const part = partOf(parts, id);
  Object.assign(part, patch);
}

export async function applyPlan(
  provider: LibraryProvider,
  plan: Plan,
  onProgress: (message: string) => void = () => {},
  signal?: AbortSignal,
  previous?: ApplyResult,
  onResult?: (result: ApplyResult) => void,
): Promise<ApplyResult> {
  const result: ApplyResult = {
    created: [...(previous?.created ?? [])],
    added: [...(previous?.added ?? [])],
    alreadyPresent: [...(previous?.alreadyPresent ?? [])],
    failed: [],
    parts: previous?.parts ? previous.parts.map((part) => ({ ...part, trackIds: [...part.trackIds] })) : [],
  };
  const parts = result.parts!;
  const createdByKey = new Map(result.created.map((entry) => [entry.key, entry.playlistId]));
  const report = () => onResult?.(result);

  const halt = (error: unknown, part: ApplyPart): boolean => {
    const stopped = stopFrom(error);
    if (!stopped) return false;
    part.status = stopped.reason === "unknown" ? "unknown" : "failed";
    part.message = error instanceof Error ? error.message : stopped.message;
    result.failed.push({
      key: part.key,
      playlistId: part.playlistId,
      trackIds: part.trackIds,
      message: part.message,
    });
    result.stopped = stopped;
    report();
    return true;
  };

  for (const [index, create] of plan.creates.entries()) {
    throwIfAborted(signal);
    const id = `create:${create.key}`;
    const existing = parts.find((part) => part.id === id);
    if (existing?.status === "done" && createdByKey.has(create.key)) continue;
    onProgress(text.progress.creatingPlaylists(index + 1, plan.creates.length, create.name));
    mark(parts, id, {
      action: "create",
      status: "pending",
      key: create.key,
      name: create.name,
      trackIds: idsForCreate(plan, create.key),
    });
    const part = partOf(parts, id);
    if (existing?.status === "unknown") {
      try {
        const listed = await provider.listPlaylists();
        const found = listed.find((playlist) => playlist.name === create.name && playlist.description === provider.tagging.newPlaylist({ name: create.name, tags: create.tags }).description);
        if (found) {
          createdByKey.set(create.key, found.id);
          result.created.push({ key: create.key, tags: create.tags, playlistId: found.id, name: found.name });
          part.status = "done";
          part.playlistId = found.id;
          report();
          continue;
        }
      } catch (error) {
        if (halt(error, part)) return result;
      }
    }
    try {
      const playlist = await provider.createPlaylist(
        provider.tagging.newPlaylist({ name: create.name, tags: create.tags }),
      );
      createdByKey.set(create.key, playlist.id);
      result.created.push({ key: create.key, tags: create.tags, playlistId: playlist.id, name: playlist.name });
      part.status = "done";
      part.playlistId = playlist.id;
      report();
    } catch (error) {
      if (halt(error, part)) return result;
      part.status = "failed";
      part.message = error instanceof Error ? error.message : text.errors.createFailed;
      result.failed.push({
        key: create.key,
        trackIds: idsForCreate(plan, create.key),
        message: part.message,
      });
      report();
    }
  }

  const adds = new Map<string, Set<string>>();
  const claims = new Map<string, Set<string>>();
  const skip = (playlistId: string, trackId: string) => {
    const existing = result.alreadyPresent.find((entry) => entry.playlistId === playlistId);
    if (existing) {
      if (!existing.trackIds.includes(trackId)) existing.trackIds.push(trackId);
    } else result.alreadyPresent.push({ playlistId, trackIds: [trackId] });
  };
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
    const alreadyAdded = new Set(result.added.filter((entry) => entry.playlistId === playlistId).flatMap((entry) => entry.trackIds));
    onProgress(text.progress.addingTracks(index + 1, additions.length));
    const readId = `read:${playlistId}`;
    mark(parts, readId, { action: "read", status: "pending", playlistId, trackIds: [...ids] });
    const readPart = partOf(parts, readId);
    let present: Set<string>;
    try {
      present = presenceMarks(await provider.getItems(playlistId));
      readPart.status = "done";
      report();
    } catch (error) {
      if (halt(error, readPart)) return result;
      readPart.status = "failed";
      readPart.message = error instanceof Error ? error.message : text.errors.addFailed;
      result.failed.push({
        playlistId,
        trackIds: [...ids],
        message: readPart.message,
      });
      report();
      continue;
    }
    const trackIds = [...ids].filter((id) => {
      if (alreadyAdded.has(id)) return false;
      const item = itemById.get(id);
      const there = item ? isPresent(present, item) : present.has(id);
      if (!there) return true;
      skip(playlistId, id);
      return false;
    });
    if (trackIds.length === 0) continue;
    for (const batch of writeBatches(trackIds)) {
      throwIfAborted(signal);
      const addId = `add:${playlistId}:${batch.join(",")}`;
      const prior = parts.find((part) => part.id === addId);
      if (prior?.status === "done") continue;
      mark(parts, addId, { action: "add", status: "pending", playlistId, trackIds: batch });
      const addPart = partOf(parts, addId);
      if (prior?.status === "unknown") {
        try {
          const latest = presenceMarks(await provider.getItems(playlistId));
          const missing = batch.filter((id) => {
            const item = itemById.get(id);
            return item ? !isPresent(latest, item) : !latest.has(id);
          });
          if (missing.length === 0) {
            for (const id of batch) skip(playlistId, id);
            addPart.status = "done";
            report();
            continue;
          }
        } catch (error) {
          if (halt(error, addPart)) return result;
        }
      }
      try {
        await provider.addTracks(playlistId, batch);
        result.added.push({ playlistId, trackIds: batch });
        addPart.status = "done";
        report();
      } catch (error) {
        if (halt(error, addPart)) return result;
        addPart.status = "failed";
        addPart.message = error instanceof Error ? error.message : text.errors.addFailed;
        result.failed.push({
          playlistId,
          trackIds: batch,
          message: addPart.message,
        });
        report();
      }
    }
  }
  result.stopped = undefined;
  report();
  return result;
}

/** Writes the plan. A library error is left for the caller to show. */
export async function confirmAndApply(input: {
  provider: LibraryProvider;
  plan: Plan;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: ApplyResult) => void;
}): Promise<{ status: "applied"; result: ApplyResult }> {
  const report = input.onProgress ?? (() => {});
  throwIfAborted(input.signal);
  return { status: "applied", result: await applyPlan(input.provider, input.plan, report, input.signal, undefined, input.onResult) };
}

export async function continuePlan(input: {
  provider: LibraryProvider;
  plan: Plan;
  result: ApplyResult;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: ApplyResult) => void;
}): Promise<ApplyResult> {
  return applyPlan(input.provider, input.plan, input.onProgress ?? (() => {}), input.signal, input.result, input.onResult);
}

export async function retryFailed(input: {
  provider: LibraryProvider;
  plan: Plan;
  failed: ApplyResult["failed"];
  result?: ApplyResult;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: ApplyResult) => void;
}): Promise<ApplyResult> {
  if (input.result?.parts) {
    return continuePlan({
      provider: input.provider,
      plan: input.plan,
      result: input.result,
      onProgress: input.onProgress,
      signal: input.signal,
      onResult: input.onResult,
    });
  }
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
