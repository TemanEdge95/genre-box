import { throwIfAborted } from "../app/abort";
import { LibraryQuotaError, type LibraryItem, type LibraryProvider, type PlaylistSummary } from "../library/types";
import { text } from "../text";
import { findDuplicates, playlistsToCompare, type CompareCreate, type CompareGroup } from "./find";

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

export interface CompareResult {
  added: CompareMove[];
  removed: CompareMove[];
  failed: CompareFailure[];
}

/** Tracks to add to the chosen playlist, then tracks to remove from every other playlist in the group. */
export function movesFor(group: CompareGroup, keepPlaylistId: string): { add: CompareMove[]; remove: CompareMove[] } {
  const keep = group.sides.find((side) => side.playlistId === keepPlaylistId);
  const present = new Set(keep?.tracks.map((track) => track.id) ?? []);
  const missing = [...new Set(group.sides.flatMap((side) => side.tracks.map((track) => track.id)))]
    .filter((id) => !present.has(id))
    .sort();
  return {
    add: missing.length > 0 ? [{ playlistId: keepPlaylistId, trackIds: missing }] : [],
    remove: group.sides
      .filter((side) => side.playlistId !== keepPlaylistId && side.tracks.length > 0)
      .map((side) => ({ playlistId: side.playlistId, trackIds: side.tracks.map((track) => track.id) })),
  };
}

export async function applyCompare(input: {
  provider: LibraryProvider;
  groups: readonly CompareGroup[];
  choices: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
}): Promise<CompareResult> {
  const result: CompareResult = { added: [], removed: [], failed: [] };
  const report = input.onProgress ?? (() => {});
  const createdIds = new Map<string, string>();
  const needed = (input.creates ?? []).filter((create) => [...input.choices.values()].includes(create.key));
  for (const [index, create] of needed.entries()) {
    throwIfAborted(input.signal);
    report(text.progress.creatingPlaylists(index + 1, needed.length, create.name));
    try {
      const playlist = await input.provider.createPlaylist(input.provider.tagging.newPlaylist({ name: create.name, tags: create.tags }));
      createdIds.set(create.key, playlist.id);
    } catch (error) {
      if (error instanceof LibraryQuotaError) throw error;
      const trackIds = input.groups
        .filter((group) => input.choices.get(group.artistId) === create.key)
        .flatMap((group) => group.sides.flatMap((side) => side.tracks.map((track) => track.id)));
      result.failed.push({
        playlistId: create.key,
        trackIds: [...new Set(trackIds)],
        message: error instanceof Error ? error.message : text.errors.createFailed,
        action: "add",
      });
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
    if (!created && !group.sides.some((side) => side.playlistId === keep)) continue;
    const moves = movesFor(group, keep);
    report(text.progress.movingArtist(index + 1, chosen.length, group.artistName));
    let added = true;
    for (const move of moves.add) {
      try {
        await input.provider.addTracks(move.playlistId, move.trackIds);
        result.added.push(move);
      } catch (error) {
        if (error instanceof LibraryQuotaError) throw error;
        added = false;
        result.failed.push({
          playlistId: move.playlistId,
          trackIds: move.trackIds,
          message: error instanceof Error ? error.message : text.errors.addFailed,
          action: "add",
          pendingRemoves: moves.remove,
        });
      }
    }
    if (!added) continue;
    for (const move of moves.remove) {
      throwIfAborted(input.signal);
      try {
        await input.provider.removeTracks(move.playlistId, move.trackIds);
        result.removed.push(move);
      } catch (error) {
        if (error instanceof LibraryQuotaError) throw error;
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

export async function retryCompare(input: {
  provider: LibraryProvider;
  failed: readonly CompareFailure[];
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
}): Promise<CompareResult> {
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
      if (error instanceof LibraryQuotaError) throw error;
      result.failed.push({ ...failure, message: error instanceof Error ? error.message : failure.message });
      continue;
    }
    for (const move of failure.pendingRemoves ?? []) {
      throwIfAborted(input.signal);
      try {
        await input.provider.removeTracks(move.playlistId, move.trackIds);
        result.removed.push(move);
      } catch (error) {
        if (error instanceof LibraryQuotaError) throw error;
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
  return { playlists: [...input.playlists], itemsByPlaylist, groups: findDuplicates(input.playlists, itemsByPlaylist) };
}

/** Writes the chosen moves. A library error is left for the caller to show. */
export async function confirmCompare(input: {
  provider: LibraryProvider;
  groups: readonly CompareGroup[];
  choices: ReadonlyMap<string, string>;
  creates?: readonly CompareCreate[];
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
}): Promise<{ status: "applied"; result: CompareResult }> {
  return { status: "applied", result: await applyCompare(input) };
}
