import type { LibraryProvider } from "../library/types";
import { buildPlan, decisionsFromPlan, destinationSignature, type Plan } from "./build";

export interface ApplyResult {
  created: Array<{ tag: string; playlistId: string; name: string }>;
  added: Array<{ playlistId: string; trackIds: string[] }>;
  alreadyPresent: Array<{ playlistId: string; trackIds: string[] }>;
  failed: Array<{ tag?: string; playlistId?: string; trackIds: string[]; message: string }>;
}

function idsForCreate(plan: Plan, tag: string): string[] {
  return plan.rows
    .filter((row) => row.destinations.some((destination) => destination.kind === "create" && destination.tag === tag))
    .map((row) => row.item.id)
    .filter(Boolean);
}

export async function applyPlan(provider: LibraryProvider, plan: Plan): Promise<ApplyResult> {
  const result: ApplyResult = { created: [], added: [], alreadyPresent: [], failed: [] };
  const createdByTag = new Map<string, string>();
  for (const create of plan.creates) {
    try {
      const playlist = await provider.createPlaylist({
        name: create.name,
        description: create.description,
        isPublic: false,
      });
      createdByTag.set(create.tag, playlist.id);
      result.created.push({ tag: create.tag, playlistId: playlist.id, name: playlist.name });
    } catch (error) {
      result.failed.push({
        tag: create.tag,
        trackIds: idsForCreate(plan, create.tag),
        message: error instanceof Error ? error.message : "Create failed",
      });
    }
  }
  const adds = new Map<string, Set<string>>();
  for (const row of plan.rows) {
    if (!row.item.id || row.state === "skipped") continue;
    for (const destination of row.destinations) {
      if (destination.kind === "existing") {
        if (destination.playlistId === plan.sourcePlaylistId) continue;
        if (destination.alreadyPresent) {
          const existing = result.alreadyPresent.find((entry) => entry.playlistId === destination.playlistId);
          if (existing) existing.trackIds.push(row.item.id);
          else result.alreadyPresent.push({ playlistId: destination.playlistId, trackIds: [row.item.id] });
          continue;
        }
        const set = adds.get(destination.playlistId) ?? new Set<string>();
        set.add(row.item.id);
        adds.set(destination.playlistId, set);
      } else {
        const playlistId = createdByTag.get(destination.tag);
        if (!playlistId || playlistId === plan.sourcePlaylistId) continue;
        const set = adds.get(playlistId) ?? new Set<string>();
        set.add(row.item.id);
        adds.set(playlistId, set);
      }
    }
  }
  for (const [playlistId, ids] of adds) {
    if (playlistId === plan.sourcePlaylistId) continue;
    const trackIds = [...ids];
    try {
      await provider.addTracks(playlistId, trackIds);
      result.added.push({ playlistId, trackIds });
    } catch (error) {
      result.failed.push({ playlistId, trackIds, message: error instanceof Error ? error.message : "Add failed" });
    }
  }
  return result;
}

async function refreshed(provider: LibraryProvider, plan: Plan): Promise<Plan> {
  const playlists = await provider.listPlaylists();
  const trackIdsByPlaylist = new Map<string, Set<string>>();
  for (const playlist of playlists) {
    if (!playlist.canAddTracks || playlist.id === plan.sourcePlaylistId) continue;
    const items = await provider.getItems(playlist.id);
    trackIdsByPlaylist.set(
      playlist.id,
      new Set(items.filter((item) => item.kind === "track" && item.id).map((item) => item.id)),
    );
  }
  return buildPlan({
    sourcePlaylistId: plan.sourcePlaylistId,
    entries: decisionsFromPlan(plan),
    playlists,
    trackIdsByPlaylist,
    createNames: new Map(plan.creates.map((create) => [create.tag, create.name])),
  });
}

export async function confirmAndApply(input: {
  provider: LibraryProvider;
  plan: Plan;
}): Promise<{ status: "stale"; plan: Plan } | { status: "applied"; result: ApplyResult }> {
  const fresh = await refreshed(input.provider, input.plan);
  if (destinationSignature(fresh) !== destinationSignature(input.plan)) return { status: "stale", plan: fresh };
  return { status: "applied", result: await applyPlan(input.provider, fresh) };
}

export async function retryFailed(input: {
  provider: LibraryProvider;
  plan: Plan;
  failed: ApplyResult["failed"];
}): Promise<ApplyResult> {
  const failedTags = new Set(input.failed.filter((failure) => failure.tag && !failure.playlistId).map((failure) => failure.tag!));
  const narrowed: Plan = {
    ...input.plan,
    creates: input.plan.creates.filter((create) => failedTags.has(create.tag)),
    rows: input.plan.rows.map((row) => ({
      ...row,
      destinations: row.destinations.filter((destination) => destination.kind === "create" && failedTags.has(destination.tag)),
    })),
  };
  const created = await applyPlan(input.provider, narrowed);
  for (const failure of input.failed) {
    if (!failure.playlistId) continue;
    const present = new Set((await input.provider.getItems(failure.playlistId)).map((item) => item.id));
    const trackIds = failure.trackIds.filter((id) => !present.has(id));
    if (trackIds.length === 0 || failure.playlistId === input.plan.sourcePlaylistId) continue;
    try {
      await input.provider.addTracks(failure.playlistId, trackIds);
      created.added.push({ playlistId: failure.playlistId, trackIds });
    } catch (error) {
      created.failed.push({
        playlistId: failure.playlistId,
        trackIds,
        message: error instanceof Error ? error.message : "Add failed",
      });
    }
  }
  return created;
}
