import { throwIfAborted } from "../app/abort";
import { type LibraryItem, type LibraryProvider, type PlaylistSummary } from "../library/types";
import { text } from "../text";
import { findDuplicates, type CompareCreate, type CompareGroup } from "./find";
import { stopFrom, writeBatches, type ApplyStop, type PartStatus } from "../plan/progress";

export type { ApplyStop, PartStatus };

export interface CompareMove {
  playlistId: string;
  trackIds: string[];
}

export interface CompareFailure {
  playlistId: string;
  trackIds: string[];
  message: string;
  action: "add" | "remove";
  /** Removes that wait until this add succeeds, so a failed add does not delete the only copy. */
  pendingRemoves?: CompareMove[];
}

export interface ComparePart {
  id: string;
  action: "create" | "add" | "remove";
  status: PartStatus;
  artistId?: string;
  key?: string;
  playlistId: string;
  trackIds: string[];
  message?: string;
  pendingRemoves?: CompareMove[];
}

export interface CompareResult {
  added: CompareMove[];
  removed: CompareMove[];
  failed: CompareFailure[];
  parts?: ComparePart[];
  stopped?: ApplyStop;
}

/** Tracks to add to the chosen playlist, then tracks to remove from every other playlist in the group. */
export function movesFor(
  group: CompareGroup,
  keepPlaylistId: string,
  held: ReadonlySet<string> = new Set(),
): { add: CompareMove[]; remove: CompareMove[] } {
  const keep = group.sides.find((side) => side.playlistId === keepPlaylistId);
  const present = new Set(keep?.tracks.map((track) => track.id) ?? []);
  const missing = [...new Set(group.sides.flatMap((side) => side.tracks.map((track) => track.id)))]
    .filter((id) => !present.has(id) && !held.has(id))
    .sort();
  return {
    add: missing.length > 0 ? [{ playlistId: keepPlaylistId, trackIds: missing }] : [],
    remove: group.sides
      .filter((side) => side.playlistId !== keepPlaylistId)
      .map((side) => ({
        playlistId: side.playlistId,
        trackIds: side.tracks.map((track) => track.id).filter((id) => !held.has(id)),
      }))
      .filter((side) => side.trackIds.length > 0),
  };
}

function partOf(parts: ComparePart[], id: string, seed: ComparePart): ComparePart {
  const existing = parts.find((part) => part.id === id);
  if (existing) return existing;
  parts.push(seed);
  return seed;
}

async function tracksIn(provider: LibraryProvider, playlistId: string): Promise<Set<string>> {
  return new Set((await provider.getItems(playlistId)).map((item) => item.id));
}

export async function applyCompare(input: {
  provider: LibraryProvider;
  groups: readonly CompareGroup[];
  choices: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  heldTrackIds?: ReadonlySet<string>;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  previous?: CompareResult;
  onResult?: (result: CompareResult) => void;
}): Promise<CompareResult> {
  const result: CompareResult = {
    added: [...(input.previous?.added ?? [])],
    removed: [...(input.previous?.removed ?? [])],
    failed: [],
    parts: input.previous?.parts ? input.previous.parts.map((part) => ({ ...part, trackIds: [...part.trackIds] })) : [],
  };
  const parts = result.parts!;
  const reportProgress = input.onProgress ?? (() => {});
  const report = () => input.onResult?.(result);
  const createdIds = new Map<string, string>();
  for (const part of parts) {
    if (part.action === "create" && part.status === "done" && part.key) createdIds.set(part.key, part.playlistId);
  }

  const halt = (error: unknown, part: ComparePart, failure: CompareFailure): boolean => {
    const stopped = stopFrom(error);
    if (!stopped) return false;
    part.status = stopped.reason === "unknown" ? "unknown" : "failed";
    part.message = error instanceof Error ? error.message : stopped.message;
    result.failed.push({ ...failure, message: part.message });
    result.stopped = stopped;
    report();
    return true;
  };

  const needed = (input.creates ?? []).filter((create) => [...input.choices.values()].includes(create.key));
  for (const [index, create] of needed.entries()) {
    throwIfAborted(input.signal);
    const id = `create:${create.key}`;
    const existing = parts.find((part) => part.id === id);
    if (existing?.status === "done" && createdIds.has(create.key)) continue;
    reportProgress(text.progress.creatingPlaylists(index + 1, needed.length, create.name));
    const trackIds = input.groups
      .filter((group) => input.choices.get(group.artistId) === create.key)
      .flatMap((group) => group.sides.flatMap((side) => side.tracks.map((track) => track.id)));
    const part = partOf(parts, id, {
      id,
      action: "create",
      status: "pending",
      key: create.key,
      playlistId: create.key,
      trackIds: [...new Set(trackIds)],
    });
    if (existing?.status === "unknown") {
      try {
        const listed = await input.provider.listPlaylists();
        const description = input.provider.tagging.newPlaylist({ name: create.name, tags: create.tags }).description;
        const found = listed.find((playlist) => playlist.name === create.name && playlist.description === description);
        if (found) {
          createdIds.set(create.key, found.id);
          part.status = "done";
          part.playlistId = found.id;
          report();
          continue;
        }
      } catch (error) {
        if (halt(error, part, { playlistId: create.key, trackIds: part.trackIds, message: "", action: "add" })) return result;
      }
    }
    try {
      const playlist = await input.provider.createPlaylist(input.provider.tagging.newPlaylist({ name: create.name, tags: create.tags }));
      createdIds.set(create.key, playlist.id);
      part.status = "done";
      part.playlistId = playlist.id;
      report();
    } catch (error) {
      if (halt(error, part, { playlistId: create.key, trackIds: part.trackIds, message: "", action: "add" })) return result;
      part.status = "failed";
      part.message = error instanceof Error ? error.message : text.errors.createFailed;
      result.failed.push({
        playlistId: create.key,
        trackIds: part.trackIds,
        message: part.message,
        action: "add",
      });
      report();
    }
  }

  const chosen = input.groups.filter((group) => input.choices.has(group.artistId));
  for (const [index, group] of chosen.entries()) {
    throwIfAborted(input.signal);
    const chosenId = input.choices.get(group.artistId);
    if (!chosenId) continue;
    const created = createdIds.get(chosenId);
    if ((input.creates ?? []).some((create) => create.key === chosenId) && !created) continue;
    const keep = created ?? chosenId;
    if (!created && !keep) continue;
    const moves = movesFor(group, keep, input.heldTrackIds);
    reportProgress(text.progress.movingArtist(index + 1, chosen.length, group.artistName));
    let added = true;
    for (const move of moves.add) {
      for (const batch of writeBatches(move.trackIds)) {
        throwIfAborted(input.signal);
        const id = `${group.artistId}:add:${move.playlistId}:${batch.join(",")}`;
        const prior = parts.find((part) => part.id === id);
        if (prior?.status === "done") continue;
        const part = partOf(parts, id, {
          id,
          action: "add",
          status: "pending",
          artistId: group.artistId,
          playlistId: move.playlistId,
          trackIds: batch,
          pendingRemoves: moves.remove,
        });
        let trackIds = batch;
        if (prior?.status === "unknown" || prior?.status === "failed") {
          try {
            const present = await tracksIn(input.provider, move.playlistId);
            trackIds = batch.filter((trackId) => !present.has(trackId));
            if (trackIds.length === 0) {
              part.status = "done";
              report();
              continue;
            }
          } catch (error) {
            if (halt(error, part, { playlistId: move.playlistId, trackIds: batch, message: "", action: "add", pendingRemoves: moves.remove })) {
              return result;
            }
          }
        }
        try {
          await input.provider.addTracks(move.playlistId, trackIds);
          result.added.push({ playlistId: move.playlistId, trackIds });
          part.status = "done";
          report();
        } catch (error) {
          if (halt(error, part, { playlistId: move.playlistId, trackIds: batch, message: "", action: "add", pendingRemoves: moves.remove })) {
            return result;
          }
          added = false;
          part.status = "failed";
          part.message = error instanceof Error ? error.message : text.errors.addFailed;
          result.failed.push({
            playlistId: move.playlistId,
            trackIds: batch,
            message: part.message,
            action: "add",
            pendingRemoves: moves.remove,
          });
          report();
        }
      }
    }
    if (!added) continue;
    const addParts = parts.filter((part) => part.artistId === group.artistId && part.action === "add");
    if (addParts.some((part) => part.status !== "done") && moves.add.length > 0) continue;
    for (const move of moves.remove) {
      for (const batch of writeBatches(move.trackIds)) {
        throwIfAborted(input.signal);
        const id = `${group.artistId}:remove:${move.playlistId}:${batch.join(",")}`;
        const prior = parts.find((part) => part.id === id);
        if (prior?.status === "done") continue;
        const part = partOf(parts, id, {
          id,
          action: "remove",
          status: "pending",
          artistId: group.artistId,
          playlistId: move.playlistId,
          trackIds: batch,
        });
        let trackIds = batch;
        if (prior?.status === "unknown" || prior?.status === "failed") {
          try {
            const present = await tracksIn(input.provider, move.playlistId);
            trackIds = batch.filter((trackId) => present.has(trackId));
            if (trackIds.length === 0) {
              part.status = "done";
              report();
              continue;
            }
          } catch (error) {
            if (halt(error, part, { playlistId: move.playlistId, trackIds: batch, message: "", action: "remove" })) return result;
          }
        }
        try {
          await input.provider.removeTracks(move.playlistId, trackIds);
          result.removed.push({ playlistId: move.playlistId, trackIds });
          part.status = "done";
          report();
        } catch (error) {
          if (halt(error, part, { playlistId: move.playlistId, trackIds: batch, message: "", action: "remove" })) return result;
          part.status = "failed";
          part.message = error instanceof Error ? error.message : text.errors.removeFailed;
          result.failed.push({
            playlistId: move.playlistId,
            trackIds: batch,
            message: part.message,
            action: "remove",
          });
          report();
        }
      }
    }
  }
  result.stopped = undefined;
  report();
  return result;
}

export async function continueCompare(input: {
  provider: LibraryProvider;
  groups: readonly CompareGroup[];
  choices: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  heldTrackIds?: ReadonlySet<string>;
  result: CompareResult;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: CompareResult) => void;
}): Promise<CompareResult> {
  return applyCompare({ ...input, previous: input.result });
}

export async function retryCompare(input: {
  provider: LibraryProvider;
  failed: readonly CompareFailure[];
  result?: CompareResult;
  groups?: readonly CompareGroup[];
  choices?: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  heldTrackIds?: ReadonlySet<string>;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: CompareResult) => void;
}): Promise<CompareResult> {
  if (input.result?.parts && input.groups && input.choices) {
    return continueCompare({
      provider: input.provider,
      groups: input.groups,
      choices: input.choices,
      creates: input.creates,
      heldTrackIds: input.heldTrackIds,
      result: input.result,
      onProgress: input.onProgress,
      signal: input.signal,
      onResult: input.onResult,
    });
  }
  const result: CompareResult = { added: [], removed: [], failed: [] };
  const report = input.onProgress ?? (() => {});
  for (const [index, failure] of input.failed.entries()) {
    throwIfAborted(input.signal);
    report(text.progress.retryingFailedAdds(index + 1, input.failed.length));
    try {
      if (failure.action === "add") await input.provider.addTracks(failure.playlistId, failure.trackIds);
      else await input.provider.removeTracks(failure.playlistId, failure.trackIds);
      if (failure.action === "add") result.added.push({ playlistId: failure.playlistId, trackIds: failure.trackIds });
      else result.removed.push({ playlistId: failure.playlistId, trackIds: failure.trackIds });
    } catch (error) {
      const stopped = stopFrom(error);
      if (stopped) {
        result.failed.push({ ...failure, message: error instanceof Error ? error.message : failure.message });
        result.stopped = stopped;
        return result;
      }
      result.failed.push({ ...failure, message: error instanceof Error ? error.message : failure.message });
      continue;
    }
    for (const move of failure.pendingRemoves ?? []) {
      throwIfAborted(input.signal);
      try {
        await input.provider.removeTracks(move.playlistId, move.trackIds);
        result.removed.push(move);
      } catch (error) {
        const stopped = stopFrom(error);
        if (stopped) {
          result.failed.push({
            playlistId: move.playlistId,
            trackIds: move.trackIds,
            message: error instanceof Error ? error.message : text.errors.removeFailed,
            action: "remove",
          });
          result.stopped = stopped;
          return result;
        }
        result.failed.push({
          playlistId: move.playlistId,
          trackIds: move.trackIds,
          message: error instanceof Error ? error.message : text.errors.removeFailed,
          action: "remove",
        });
      }
    }
  }
  return result;
}

/** Reads the tracks of the playlists being compared, skipping one whose revision has not changed. */
export async function readCompared(input: {
  playlists: readonly PlaylistSummary[];
  provider: LibraryProvider;
  knownPlaylists: readonly PlaylistSummary[];
  knownItems: ReadonlyMap<string, readonly LibraryItem[]>;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  groupsFrom?: (playlists: readonly PlaylistSummary[], itemsByPlaylist: ReadonlyMap<string, readonly LibraryItem[]>) => CompareGroup[];
}): Promise<{ playlists: PlaylistSummary[]; itemsByPlaylist: Map<string, LibraryItem[]>; groups: CompareGroup[] }> {
  const report = input.onProgress ?? (() => {});
  const earlier = new Map(input.knownPlaylists.map((playlist) => [playlist.id, playlist]));
  const itemsByPlaylist = new Map<string, LibraryItem[]>();
  for (const [index, playlist] of input.playlists.entries()) {
    throwIfAborted(input.signal);
    const saved = input.knownItems.get(playlist.id);
    const previous = earlier.get(playlist.id);
    if (saved && previous?.revision && previous.revision === playlist.revision) {
      itemsByPlaylist.set(playlist.id, [...saved]);
      continue;
    }
    report(text.progress.checkingPlaylists(index + 1, input.playlists.length, playlist.name));
    itemsByPlaylist.set(playlist.id, await input.provider.getItems(playlist.id));
  }
  const groupsFrom = input.groupsFrom ?? findDuplicates;
  return { playlists: [...input.playlists], itemsByPlaylist, groups: groupsFrom(input.playlists, itemsByPlaylist) };
}

/** Writes the chosen moves. A library error is left for the caller to show. */
export async function confirmCompare(input: {
  provider: LibraryProvider;
  groups: readonly CompareGroup[];
  choices: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  heldTrackIds?: ReadonlySet<string>;
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  onResult?: (result: CompareResult) => void;
}): Promise<{ status: "applied"; result: CompareResult }> {
  return { status: "applied", result: await applyCompare(input) };
}
