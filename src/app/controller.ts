import type { GenreSetup, GenreSource } from "../genres/types";
import type { LibraryAccount, LibraryProvider, LibrarySetup, PlaylistSummary } from "../library/types";
import type { MemoryFile, TagMemory } from "../memory/types";
import { parseMemoryFile } from "../memory/transfer";
import { confirmAndApply, retryFailed, type ApplyResult } from "../plan/apply";
import { buildPlan, decisionsFromPlan, type Plan } from "../plan/build";
import { scanPlaylist, type ScanContext } from "./scan";
import { recordsForChoice } from "../tags/resolve";
import { uniqueTags, type Tag } from "../tags/normalize";

const DRAFT_KEY = "genre-box.draft";

export interface AppController {
  libraryLabel: string;
  genreLabel: string;
  redirectUri: string;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getClientId(): string | null;
  setClientId(value: string): void;
  getGenreKey(): string | null;
  setGenreKey(value: string): void;
  exportMemory(): Promise<MemoryFile>;
  importMemory(value: unknown): Promise<void>;
  loadDraft(): Promise<Plan | null>;
  discardDraft(): Promise<void>;
  scan(sourcePlaylistId: string): Promise<Plan>;
  saveRow(rowKey: string, tags: string[]): Promise<Plan>;
  renameCreate(tag: string, name: string): Promise<Plan>;
  confirm(): Promise<{ status: "stale"; plan: Plan } | { status: "applied"; result: ApplyResult }>;
  retry(): Promise<ApplyResult>;
  lastResult(): ApplyResult | null;
}

interface Draft {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIds: Record<string, string[]>;
  result: ApplyResult | null;
}

export function createController(input: {
  library: LibraryProvider & LibrarySetup;
  genres: GenreSource & GenreSetup;
  memory: TagMemory;
  tutorialStorage: Storage;
}): AppController {
  const { library, genres, memory, tutorialStorage } = input;
  let draft: Draft | null = readDraft(tutorialStorage);

  function persist() {
    if (draft) tutorialStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else tutorialStorage.removeItem(DRAFT_KEY);
  }

  function contextMaps(current: Draft) {
    return new Map(Object.entries(current.trackIds).map(([id, ids]) => [id, new Set(ids)]));
  }

  function rebuild(current: Draft, entries: ReturnType<typeof decisionsFromPlan>, createNames: Map<string, string>) {
    current.plan = buildPlan({
      sourcePlaylistId: current.plan.sourcePlaylistId,
      entries,
      playlists: current.playlists,
      trackIdsByPlaylist: contextMaps(current),
      createNames,
    });
    persist();
    return current.plan;
  }

  return {
    libraryLabel: library.label,
    genreLabel: genres.label,
    redirectUri: library.redirectUri,
    getAccount: () => library.getAccount(),
    connect: () => library.connect(),
    disconnect: () => library.disconnect(),
    listPlaylists: () => library.listPlaylists(),
    getClientId: () => library.getClientId(),
    setClientId: (value) => library.setClientId(value),
    getGenreKey: () => genres.getApiKey(),
    setGenreKey: (value) => genres.setApiKey(value),
    exportMemory: () => memory.exportAll(),
    async importMemory(value) {
      await memory.replaceAll(parseMemoryFile(value));
    },
    async loadDraft() {
      draft = readDraft(tutorialStorage);
      return draft?.plan ?? null;
    },
    async discardDraft() {
      draft = null;
      persist();
    },
    async scan(sourcePlaylistId) {
      const context: ScanContext = await scanPlaylist({
        provider: library,
        genres,
        memory,
        sourcePlaylistId,
      });
      draft = {
        plan: context.plan,
        playlists: context.playlists,
        trackIds: Object.fromEntries([...context.trackIdsByPlaylist].map(([id, ids]) => [id, [...ids]])),
        result: null,
      };
      persist();
      return context.plan;
    },
    async saveRow(rowKey, tags) {
      if (!draft) throw new Error("There is no plan to update.");
      const row = draft.plan.rows.find((candidate) => candidate.key === rowKey);
      if (!row) throw new Error("That track is no longer in the plan.");
      const canonical = uniqueTags(tags);
      const existingArtistIds = new Set<string>();
      for (const artist of row.item.artists) {
        const record = await memory.getArtist(library.id, artist.id);
        if (record && record.tags.length > 0) existingArtistIds.add(artist.id);
      }
      const saved = recordsForChoice({
        providerId: library.id,
        trackId: row.item.id,
        artists: row.item.artists,
        existingArtistIds,
        tags: canonical,
        now: new Date().toISOString(),
      });
      if (saved.group) await memory.saveGroup(saved.group);
      for (const artist of saved.artists) await memory.saveArtist(artist);
      if (saved.track) await memory.saveTrack(saved.track);
      const entries = draft.plan.rows.map((candidate) =>
        candidate.key === rowKey
          ? { item: candidate.item, decision: { status: "ready" as const, tags: canonical } }
          : decisionsFromPlan({ ...draft!.plan, rows: [candidate] })[0]!,
      );
      return rebuild(draft, entries, new Map(draft.plan.creates.map((create) => [create.tag, create.name])));
    },
    async renameCreate(tag, name) {
      if (!draft) throw new Error("There is no plan to update.");
      const names = new Map(draft.plan.creates.map((create) => [create.tag, create.name]));
      names.set(tag, name);
      return rebuild(draft, decisionsFromPlan(draft.plan), names);
    },
    async confirm() {
      if (!draft) throw new Error("There is no plan to confirm.");
      const outcome = await confirmAndApply({ provider: library, plan: draft.plan });
      if (outcome.status === "stale") {
        draft.plan = outcome.plan;
        draft.result = null;
        persist();
        return outcome;
      }
      draft.result = outcome.result;
      persist();
      return outcome;
    },
    async retry() {
      if (!draft?.result) throw new Error("There is nothing to retry.");
      const result = await retryFailed({ provider: library, plan: draft.plan, failed: draft.result.failed });
      draft.result = result;
      persist();
      return result;
    },
    lastResult: () => draft?.result ?? null,
  };
}

function readDraft(storage: Storage): Draft | null {
  const raw = storage.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Draft;
    if (!parsed?.plan?.sourcePlaylistId || !Array.isArray(parsed.plan.rows)) return null;
    return parsed;
  } catch {
    return null;
  }
}
