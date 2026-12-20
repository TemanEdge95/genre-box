import type { GenreSetup, GenreSource } from "../genres/types";
import { LibraryQuotaError, type LibraryAccount, type LibraryBrand, type LibraryItem, type LibraryProvider, type LibrarySetup, type PlaylistSummary } from "../library/types";
import type { MemoryFile, TagMemory } from "../memory/types";
import { parseMemoryFile } from "../memory/transfer";
import { confirmCompare, movesFor, readCompared, retryCompare, type CompareResult } from "../compare/apply";
import { playlistsToCompare, type ArtistChoice, type CompareGroup, type CompareReview } from "../compare/find";
import { confirmAndApply, retryFailed, type ApplyResult } from "../plan/apply";
import { buildPlan, decisionsFromPlan, rowsCovered, type Plan } from "../plan/build";
import { reloadGenres } from "./reload-genres";
import { scanPlaylist, type ScanContext } from "./scan";
import { readExcludedTags } from "../compare/excluded";
import { userPlaylists } from "../library/userPlaylists";
import { COMPARE_KEY, DRAFT_KEY, PLAYLIST_CACHE_KEY } from "../preferences/keys";
import { readSavedWork, writeSavedWork, type SetupSection } from "../preferences/work";
import { text } from "../text";
import { mainArtistOf, type ChoiceScope } from "../tags/resolve";
import { uniqueTags, type Tag } from "../tags/normalize";

export interface AppController {
  /** What the library needs from the user before it can connect. */
  setup: LibrarySetup;
  /** What the genre sources need from the user, such as a key. Empty when none need anything. */
  genreSetups: GenreSetup[];
  /** How the library asks to be credited and linked. */
  brand: LibraryBrand;
  /** Where tags are kept on a playlist, as a noun for help text. */
  tagPlace: string;
  getAccount(): Promise<LibraryAccount | null>;
  /** When the library last refused for lack of quota and nothing has worked since, else null. */
  quotaBlockedAt(): number | null;
  /**
   * When to try the library again after a quota refusal. `exact` is true when the library named the
   * moment. Otherwise `at` is a day after the refusal, which is as long as this quota usually lasts.
   */
  quotaRetryAt(): { at: number; exact: boolean } | null;
  /** One playlist request on each visit. A refusal records when to come back. A success forgets the refusal. */
  checkQuota(): Promise<void>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(onProgress?: (message: string) => void, refresh?: boolean): Promise<PlaylistSummary[]>;
  /**
   * Reads the playlists already loaded, asks the genre sources, and remembers the answers.
   * A later sort uses that memory and does not ask again.
   */
  reloadGenres(playlists: readonly PlaylistSummary[], onProgress?: (message: string) => void): Promise<{ artists: number; lookupFailed: number }>;
  exportMemory(): Promise<MemoryFile>;
  importMemory(value: unknown): Promise<void>;
  loadDraft(): Promise<Plan | null>;
  discardDraft(): Promise<void>;
  scan(sourcePlaylistId: string, onProgress?: (message: string) => void): Promise<Plan>;
  /** Saves the tags of one row. With the default scope `artist`, every track in the plan by the same artists gets them. */
  saveRow(rowKey: string, tags: string[], scope?: ChoiceScope): Promise<Plan>;
  renameCreate(key: string, name: string): Promise<Plan>;
  confirm(onProgress?: (message: string) => void): Promise<ApplyResult>;
  retry(onProgress?: (message: string) => void): Promise<ApplyResult>;
  loadCompare(): Promise<CompareReview | null>;
  discardCompare(): Promise<void>;
  compare(excluded: readonly Tag[], onProgress?: (message: string) => void): Promise<CompareReview>;
  /** `null` puts the artist back to asking. */
  chooseArtist(artistId: string, choice: ArtistChoice | null): CompareReview;
  confirmCompare(onProgress?: (message: string) => void): Promise<CompareResult>;
  retryCompare(onProgress?: (message: string) => void): Promise<CompareResult>;
  lastCompareResult(): CompareResult | null;
  stop(): void;
  resume(): void;
  isStopped(): boolean;
  rememberAccount(account: LibraryAccount): void;
  savedAccount(): LibraryAccount | null;
  lastResult(): ApplyResult | null;
}

const QUOTA_BLOCK_KEY = "genre-box.quota-blocked-at";
const QUOTA_RETRY_KEY = "genre-box.quota-retry-at";
const QUOTA_RETRY_EXACT_KEY = "genre-box.quota-retry-exact";
/** Used when the library hides the real reset time. This quota usually lasts up to a day. */
const QUOTA_ASSUMED_WINDOW_MS = 24 * 60 * 60 * 1000;
const QUOTA_KEYS = [QUOTA_BLOCK_KEY, QUOTA_RETRY_KEY, QUOTA_RETRY_EXACT_KEY];

function readPlaylistCache(storage: Storage): PlaylistSummary[] | null {
  try {
    const value = JSON.parse(storage.getItem(PLAYLIST_CACHE_KEY) ?? "null") as unknown;
    if (!Array.isArray(value) || value.length === 0) return null;
    const kept = userPlaylists(value as PlaylistSummary[]);
    return kept.length > 0 ? kept : null;
  } catch {
    return null;
  }
}

function writePlaylistCache(storage: Storage, playlists: PlaylistSummary[]): void {
  try {
    storage.setItem(PLAYLIST_CACHE_KEY, JSON.stringify(playlists));
  } catch {
    // The cache is only a convenience.
  }
}

interface Draft {
  plan: Plan;
  playlists: PlaylistSummary[];
  trackIds: Record<string, string[]>;
  result: ApplyResult | null;
}

export function createController(input: {
  library: LibraryProvider & LibrarySetup;
  genres: GenreSource;
  genreSetups?: GenreSetup[];
  memory: TagMemory;
  tutorialStorage: Storage;
  activity?: {
    report: (message: string) => void;
    start(): void;
    stop(): void;
    readonly signal: AbortSignal;
    readonly stopped: boolean;
    remember(account: LibraryAccount): void;
    savedAccount(): LibraryAccount | null;
    forget(): void;
  };
}): AppController {
  const { library, genres, memory, tutorialStorage } = input;

  function begin(onProgress?: (message: string) => void) {
    input.activity?.start();
    if (onProgress && input.activity) input.activity.report = onProgress;
  }
  let draft: Draft | null = readDraft(tutorialStorage);
  let compareDraft: CompareDraft | null = readCompare(tutorialStorage);
  let compareItems = new Map<string, LibraryItem[]>();

  function reviewOf(current: CompareDraft): CompareReview {
    return { groups: current.groups, choices: current.choices };
  }

  function rememberCompare(current: CompareDraft | null) {
    compareDraft = current;
    if (current) tutorialStorage.setItem(COMPARE_KEY, JSON.stringify(current));
    else tutorialStorage.removeItem(COMPARE_KEY);
  }

  function keptChoices(previous: CompareDraft["choices"], groups: readonly CompareGroup[]): CompareDraft["choices"] {
    const next: CompareDraft["choices"] = {};
    for (const group of groups) {
      const choice = previous[group.artistId];
      if (choice === "skip") next[group.artistId] = "skip";
      else if (choice && group.sides.some((side) => side.playlistId === choice)) next[group.artistId] = choice;
    }
    return next;
  }

  function quotaBlockedAt(): number | null {
    const value = Number(tutorialStorage.getItem(QUOTA_BLOCK_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function quotaRetryAt(): { at: number; exact: boolean } | null {
    const queriedAt = quotaBlockedAt();
    const stored = Number(tutorialStorage.getItem(QUOTA_RETRY_KEY));
    const hasStored = Number.isFinite(stored) && stored > 0;
    if (queriedAt === null) {
      return hasStored ? { at: stored, exact: tutorialStorage.getItem(QUOTA_RETRY_EXACT_KEY) === "1" } : null;
    }
    const assumed = queriedAt + QUOTA_ASSUMED_WINDOW_MS;
    if (!hasStored || stored > assumed) {
      tutorialStorage.setItem(QUOTA_RETRY_KEY, String(assumed));
      tutorialStorage.removeItem(QUOTA_RETRY_EXACT_KEY);
      return { at: assumed, exact: false };
    }
    return { at: stored, exact: tutorialStorage.getItem(QUOTA_RETRY_EXACT_KEY) === "1" };
  }

  function clearQuota() {
    for (const key of QUOTA_KEYS) tutorialStorage.removeItem(key);
  }

  /**
   * Saves the time of the request that was refused, and says to come back a day after that.
   * A later refusal leaves that query time alone while the return is still ahead, so opening the app
   * cannot push the date further out. Once the saved return has passed, a new refusal starts again.
   */
  function rememberQuota(retryAt: number | null) {
    const saved = quotaRetryAt();
    if (quotaBlockedAt() !== null && saved && saved.at > Date.now()) return;

    const queriedAt = Date.now();
    tutorialStorage.setItem(QUOTA_BLOCK_KEY, String(queriedAt));
    const named = retryAt !== null && retryAt > queriedAt ? Math.round(retryAt) : null;
    if (named !== null && named <= queriedAt + QUOTA_ASSUMED_WINDOW_MS) {
      tutorialStorage.setItem(QUOTA_RETRY_KEY, String(named));
      tutorialStorage.setItem(QUOTA_RETRY_EXACT_KEY, "1");
      return;
    }
    tutorialStorage.removeItem(QUOTA_RETRY_EXACT_KEY);
    tutorialStorage.setItem(QUOTA_RETRY_KEY, String(queriedAt + QUOTA_ASSUMED_WINDOW_MS));
  }

  /**
   * A playlist request that works means the quota is back. Signing in does not: that request is in a
   * different quota, so it can succeed while playlists are still refused.
   */
  async function guarded<T>(work: () => Promise<T>, clearsQuota: boolean): Promise<T> {
    try {
      const value = await work();
      if (clearsQuota) clearQuota();
      return value;
    } catch (reason) {
      if (reason instanceof LibraryQuotaError) rememberQuota(reason.retryAt);
      throw reason;
    }
  }

  function known() {
    return draft ? { playlists: draft.playlists, trackIdsByPlaylist: contextMaps(draft) } : undefined;
  }

  function persist() {
    if (draft) tutorialStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else tutorialStorage.removeItem(DRAFT_KEY);
  }

  function contextMaps(current: Draft) {
    return new Map(Object.entries(current.trackIds).map(([id, ids]) => [id, new Set(ids)]));
  }

  function moveFailed(result: CompareResult, action: "add" | "remove", move: { playlistId: string; trackIds: string[] }) {
    return result.failed.some((failure) =>
      failure.action === action
      && failure.playlistId === move.playlistId
      && move.trackIds.some((id) => failure.trackIds.includes(id)),
    );
  }

  async function rememberComparePlaylistTags(current: CompareDraft, result: CompareResult) {
    const byId = new Map(current.playlists.map((playlist) => [playlist.id, playlist]));
    const tagsOf = library.tagging.tagsOf;
    const excluded = new Set(current.excluded);
    const now = new Date().toISOString();
    for (const group of current.groups) {
      const keep = current.choices[group.artistId];
      if (!keep || keep === "skip") continue;
      const moves = movesFor(group, keep);
      if (moves.add.some((move) => moveFailed(result, "add", move))) continue;
      if (moves.remove.some((move) => moveFailed(result, "remove", move))) continue;
      const destination = byId.get(keep);
      if (!destination) continue;
      const previous = await memory.getArtistSource(library.id, group.artistId);
      const keptExcluded = (previous?.playlistTags ?? []).filter((tag) => excluded.has(tag));
      await memory.saveArtistSource({
        providerId: library.id,
        artistId: group.artistId,
        artistName: group.artistName,
        playlistTags: uniqueTags([...tagsOf(destination), ...keptExcluded]),
        sourceTags: previous?.sourceTags ?? [],
        updatedAt: now,
      });
    }
  }

  async function rememberPlaylistTags(plan: Plan, playlists: PlaylistSummary[]) {
    const byId = new Map(playlists.map((playlist) => [playlist.id, playlist]));
    const tagsOf = library.tagging.tagsOf;
    const now = new Date().toISOString();
    for (const row of plan.rows) {
      if (row.state !== "ready") continue;
      const artist = mainArtistOf(row.item.artists);
      if (!artist) continue;
      const added: Tag[] = [];
      for (const destination of row.destinations) {
        if (destination.kind === "create") added.push(...destination.tags);
        else {
          const playlist = byId.get(destination.playlistId);
          if (playlist) added.push(...tagsOf(playlist));
        }
      }
      if (added.length === 0) continue;
      const previous = await memory.getArtistSource(library.id, artist.id);
      await memory.saveArtistSource({
        providerId: library.id,
        artistId: artist.id,
        artistName: artist.name,
        playlistTags: uniqueTags([...(previous?.playlistTags ?? []), ...added]),
        sourceTags: previous?.sourceTags ?? [],
        updatedAt: now,
      });
    }
  }

  function rebuild(current: Draft, entries: ReturnType<typeof decisionsFromPlan>, createNames: Map<string, string>) {
    const lookupFailed = current.plan.lookupFailed;
    const carried = new Map(current.plan.rows.map((row) => [row.key, row.preselected]));
    current.plan = buildPlan({
      sourcePlaylistId: current.plan.sourcePlaylistId,
      entries,
      playlists: current.playlists,
      trackIdsByPlaylist: contextMaps(current),
      tagsOf: library.tagging.tagsOf,
      createNames,
      excluded: readExcludedTags(tutorialStorage),
    });
    for (const row of current.plan.rows) {
      const kept = carried.get(row.key);
      if (row.state === "ask" && kept && kept.length > 0) {
        const allowed = kept.filter((tag) => !readExcludedTags(tutorialStorage).includes(tag));
        if (allowed.length > 0) row.preselected = allowed;
      }
    }
    if (lookupFailed) current.plan.lookupFailed = lookupFailed;
    persist();
    return current.plan;
  }

  return {
    setup: library,
    genreSetups: input.genreSetups ?? [],
    brand: library.brand,
    get tagPlace() {
      return library.tagging.tagPlace;
    },
    async getAccount() {
      // While the quota is used up, a page load must not spend requests on checking the account.
      const saved = quotaBlockedAt() ? input.activity?.savedAccount() : null;
      return saved ?? guarded(() => library.getAccount(), false);
    },
    quotaBlockedAt,
    quotaRetryAt,
    async checkQuota() {
      await guarded(() => library.checkQuota(), true);
    },
    connect() {
      clearQuota();
      return library.connect();
    },
    async disconnect() {
      await library.disconnect();
      // What the library supplied is deleted with the connection. Tag memory is the user's own and stays.
      draft = null;
      compareDraft = null;
      compareItems = new Map();
      for (const key of [DRAFT_KEY, COMPARE_KEY, PLAYLIST_CACHE_KEY, ...QUOTA_KEYS]) tutorialStorage.removeItem(key);
      input.activity?.forget();
    },
    async listPlaylists(onProgress, refresh = false) {
      if (!refresh) {
        const saved = readPlaylistCache(tutorialStorage);
        if (saved) return saved;
        if (quotaBlockedAt()) return [];
      }
      begin(onProgress);
      const fresh = await guarded(() => library.listPlaylists(), true);
      writePlaylistCache(tutorialStorage, fresh);
      return fresh;
    },
    async reloadGenres(playlists, onProgress) {
      begin(onProgress);
      return guarded(() => reloadGenres({
        provider: library,
        genres,
        memory,
        playlists,
        onProgress,
        signal: input.activity?.signal,
      }), true);
    },
    async exportMemory() {
      const file = await memory.exportAll();
      const sections: SetupSection[] = [library, ...(input.genreSetups ?? [])];
      return { ...file, preferences: readSavedWork(tutorialStorage, sections) };
    },
    async importMemory(value) {
      const file = parseMemoryFile(value);
      await memory.replaceAll(file);
      if (!file.preferences) return;
      const sections: SetupSection[] = [library, ...(input.genreSetups ?? [])];
      writeSavedWork(tutorialStorage, file.preferences, sections);
      draft = readDraft(tutorialStorage);
      compareDraft = readCompare(tutorialStorage);
      compareItems = new Map();
    },
    async loadDraft() {
      draft = readDraft(tutorialStorage);
      return draft?.plan ?? null;
    },
    async discardDraft() {
      draft = null;
      persist();
    },
    async scan(sourcePlaylistId, onProgress) {
      begin(onProgress);
      const context: ScanContext = await guarded(() => scanPlaylist({
        provider: library,
        genres,
        memory,
        sourcePlaylistId,
        known: known(),
        onProgress,
        signal: input.activity?.signal,
        excluded: readExcludedTags(tutorialStorage),
      }), true);
      writePlaylistCache(tutorialStorage, context.playlists);
      draft = {
        plan: context.plan,
        playlists: context.playlists,
        trackIds: Object.fromEntries([...context.trackIdsByPlaylist].map(([id, ids]) => [id, [...ids]])),
        result: null,
      };
      persist();
      return context.plan;
    },
    async saveRow(rowKey, tags, scope = "artist") {
      if (!draft) throw new Error(text.errors.noPlanToUpdate);
      const row = draft.plan.rows.find((candidate) => candidate.key === rowKey);
      if (!row) throw new Error(text.errors.trackNotInPlan);
      const covered = rowsCovered(draft.plan, row, scope);
      const banned = new Set(readExcludedTags(tutorialStorage));
      const canonical = uniqueTags(tags).filter((tag) => !banned.has(tag));
      if (canonical.length === 0) return draft.plan;
      const coveredKeys = new Set(covered.map((candidate) => candidate.key));
      const entries = draft.plan.rows.map((candidate) =>
        coveredKeys.has(candidate.key)
          ? { item: candidate.item, decision: { status: "ready" as const, tags: canonical } }
          : decisionsFromPlan({ ...draft!.plan, rows: [candidate] })[0]!,
      );
      const plan = rebuild(draft, entries, new Map(draft.plan.creates.map((create) => [create.key, create.name])));
      // A later ask with the same main artist takes the tags just saved, and stays unsaved.
      const mainId = scope === "artist" ? row.item.artists.find((artist) => artist.id)?.id : undefined;
      if (mainId) {
        for (const candidate of plan.rows) {
          if (candidate.state !== "ask" || coveredKeys.has(candidate.key)) continue;
          if (candidate.item.artists.find((artist) => artist.id)?.id === mainId) candidate.preselected = canonical;
        }
        persist();
      }
      return plan;
    },
    async renameCreate(key, name) {
      if (!draft) throw new Error(text.errors.noPlanToUpdate);
      const names = new Map(draft.plan.creates.map((create) => [create.key, create.name]));
      names.set(key, name);
      return rebuild(draft, decisionsFromPlan(draft.plan), names);
    },
    async confirm(onProgress) {
      begin(onProgress);
      if (!draft) throw new Error(text.errors.noPlanToConfirm);
      const outcome = await guarded(() => confirmAndApply({
        provider: library,
        plan: draft!.plan,
        onProgress,
        signal: input.activity?.signal,
      }), true);
      draft.result = outcome.result;
      persist();
      await rememberPlaylistTags(draft.plan, draft.playlists);
      const file = await memory.exportAll();
      await memory.replaceAll({ ...file, artistTags: [], groupTags: [], trackTags: [] });
      return outcome.result;
    },
    async retry(onProgress) {
      begin(onProgress);
      if (!draft?.result) throw new Error(text.errors.nothingToRetry);
      const result = await guarded(() => retryFailed({
        provider: library,
        plan: draft!.plan,
        failed: draft!.result!.failed,
        onProgress,
        signal: input.activity?.signal,
      }), true);
      draft.result = result;
      persist();
      return result;
    },
    stop() {
      input.activity?.stop();
    },
    resume() {
      input.activity?.start();
    },
    isStopped: () => input.activity?.stopped === true,
    rememberAccount(account) {
      input.activity?.remember(account);
    },
    savedAccount: () => input.activity?.savedAccount() ?? null,
    lastResult: () => draft?.result ?? null,
    async loadCompare() {
      compareDraft = readCompare(tutorialStorage);
      return compareDraft ? reviewOf(compareDraft) : null;
    },
    async discardCompare() {
      compareItems = new Map();
      rememberCompare(null);
    },
    async compare(excluded, onProgress) {
      begin(onProgress);
      let listed = readPlaylistCache(tutorialStorage);
      if (!listed) {
        listed = quotaBlockedAt() ? [] : await guarded(() => library.listPlaylists(), true);
        if (listed.length > 0) writePlaylistCache(tutorialStorage, listed);
      }
      const included = playlistsToCompare(listed, library.tagging.tagsOf, excluded);
      const read = await guarded(() => readCompared({
        provider: library,
        playlists: included,
        knownPlaylists: compareDraft?.playlists ?? [],
        knownItems: compareItems,
        onProgress,
        signal: input.activity?.signal,
      }), true);
      compareItems = read.itemsByPlaylist;
      const next: CompareDraft = {
        excluded: [...excluded],
        playlists: read.playlists,
        groups: read.groups,
        choices: keptChoices(compareDraft?.choices ?? {}, read.groups),
        result: null,
      };
      rememberCompare(next);
      return reviewOf(next);
    },
    chooseArtist(artistId, choice) {
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const choices = { ...compareDraft.choices };
      if (choice === null) delete choices[artistId];
      else choices[artistId] = choice;
      compareDraft = { ...compareDraft, choices, result: null };
      rememberCompare(compareDraft);
      return reviewOf(compareDraft);
    },
    async confirmCompare(onProgress) {
      begin(onProgress);
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const outcome = await guarded(() => confirmCompare({
        provider: library,
        groups: compareDraft!.groups,
        choices: new Map(Object.entries(compareDraft!.choices).filter((entry): entry is [string, string] => entry[1] !== "skip")),
        onProgress,
        signal: input.activity?.signal,
      }), true);
      compareDraft = { ...compareDraft, result: outcome.result };
      rememberCompare(compareDraft);
      await rememberComparePlaylistTags(compareDraft, outcome.result);
      return outcome.result;
    },
    async retryCompare(onProgress) {
      begin(onProgress);
      if (!compareDraft?.result) throw new Error(text.errors.nothingToRetry);
      const result = await guarded(() => retryCompare({
        provider: library,
        failed: compareDraft!.result!.failed,
        onProgress,
        signal: input.activity?.signal,
      }), true);
      compareDraft = { ...compareDraft, result };
      rememberCompare(compareDraft);
      await rememberComparePlaylistTags(compareDraft, result);
      return result;
    },
    lastCompareResult: () => compareDraft?.result ?? null,
  };
}

interface CompareDraft {
  excluded: Tag[];
  playlists: PlaylistSummary[];
  groups: CompareGroup[];
  choices: Record<string, ArtistChoice>;
  result: CompareResult | null;
}

function readCompare(storage: Storage): CompareDraft | null {
  const raw = storage.getItem(COMPARE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CompareDraft;
    if (!Array.isArray(parsed?.groups) || !parsed.choices || !Array.isArray(parsed.playlists)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readDraft(storage: Storage): Draft | null {
  const raw = storage.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Draft;
    if (!parsed?.plan?.sourcePlaylistId || !Array.isArray(parsed.plan.rows)) return null;
    // Plans saved before playlists could cover several tags have a different shape.
    const creates: unknown = parsed.plan.creates;
    if (!Array.isArray(creates) || creates.some((create) => typeof create?.key !== "string" || !Array.isArray(create?.tags))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
