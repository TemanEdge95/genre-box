import type { GenreSetup, GenreSource } from "../genres/types";
import { LibraryQuotaError, type LibraryAccount, type LibraryBrand, type LibraryItem, type LibraryProvider, type LibrarySetup, type PlaylistSummary } from "../library/types";
import type { MemoryFile, TagMemory } from "../memory/types";
import { parseMemoryFile } from "../memory/transfer";
import { confirmCompare, continueCompare, movesFor, readCompared, retryCompare, type CompareResult } from "../compare/apply";
import { findMoveArtists, moveDestinations, playlistsToCompare, samePlaylistName, type ArtistChoice, type CompareCreate, type CompareGroup, type CompareReview, type MoveReview } from "../compare/find";
import { isUserPlaylist } from "../library/userPlaylists";
import { confirmAndApply, continuePlan, retryFailed, type ApplyResult } from "../plan/apply";
import { buildPlan, decisionsFromPlan, rowsCovered, type Plan } from "../plan/build";
import { reloadGenres } from "./reload-genres";
import { scanPlaylist, type ScanContext } from "./scan";
import { readExcludedTags } from "../compare/excluded";
import { heldMarksFrom, heldTrackIds, isHeldTrack, playlistsWithExcludedTags, withHeldTracks } from "../compare/held";
import { COMPARE_KEY, DRAFT_KEY, EXCLUDED_KEY, LEGACY_EXCLUDED_KEY, LIGHT_LOADS_KEY, MOVE_KEY, PLAYLIST_CACHE_KEY, PLAYLIST_ITEMS_KEY } from "../preferences/keys";
import { cachedLibrary, itemsByPlaylist } from "./cached-library";
import { savedLibrary } from "./saved-library";
import { dropChangedPlaylistItems, forgetPlaylistItems, readPlaylistCache, writePlaylistCache } from "./playlist-cache";
import { readSavedWork, writeSavedWork, type SetupSection } from "../preferences/work";
import { text } from "../text";
import { mainArtistOf, type ChoiceScope } from "../tags/resolve";
import { normalizeTag, uniqueTags, type Tag } from "../tags/normalize";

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
  /** Replaces the remembered genre tags of these artists. Playlist tags stay as they are. */
  saveArtistGenres(changes: ReadonlyArray<{ artistId: string; tags: readonly Tag[] }>): Promise<void>;
  /**
   * Remembers a new artist and their genre tags.
   * Returns false when the name is empty or an artist with that name is already saved.
   */
  addArtist(artist: { name: string; tags: readonly Tag[] }): Promise<boolean>;
  /** Forgets a saved artist and the tags remembered for them. */
  removeArtist(artistId: string): Promise<void>;
  loadDraft(): Promise<Plan | null>;
  discardDraft(): Promise<void>;
  scan(sourcePlaylistId: string, onProgress?: (message: string) => void): Promise<Plan>;
  /** Saves the tags of one row. With the default scope `artist`, every track in the plan by the same artists gets them. */
  saveRow(rowKey: string, tags: string[], scope?: ChoiceScope): Promise<Plan>;
  /** Puts a skipped row back to ask. */
  askAgain(rowKey: string): Promise<Plan>;
  renameCreate(key: string, name: string): Promise<Plan>;
  /**
   * Drops a playlist this plan would create.
   * Tracks that only had its genres return to ask.
   */
  removeCreate(key: string): Promise<Plan>;
  confirm(onProgress?: (message: string) => void): Promise<ApplyResult>;
  retry(onProgress?: (message: string) => void): Promise<ApplyResult>;
  loadCompare(): Promise<CompareReview | null>;
  discardCompare(): Promise<void>;
  compare(excluded: readonly Tag[], onProgress?: (message: string) => void): Promise<CompareReview>;
  /** `null` puts the artist back to asking. */
  chooseArtist(artistId: string, choice: ArtistChoice | null): CompareReview;
  /**
   * Adds a playlist to create for this compare, or merges tags into one that already has this name.
   * Returns false when the name is empty or an existing library playlist already has it.
   */
  createComparePlaylist(artistId: string, playlist: { name: string; tags: readonly Tag[] }): CompareReview | false;
  /**
   * Changes the name or tags of a playlist this compare will create.
   * Returns false when the name is empty, the playlist is missing, or another playlist already has that name.
   */
  updateComparePlaylist(key: string, playlist: { name: string; tags: readonly Tag[] }): CompareReview | false;
  /**
   * Drops a playlist this compare would create.
   * Artists who were going into it return to ask, skipped, or ready, matching the choice they had before.
   */
  removeComparePlaylist(key: string): CompareReview | false;
  confirmCompare(onProgress?: (message: string) => void): Promise<CompareResult>;
  retryCompare(onProgress?: (message: string) => void): Promise<CompareResult>;
  lastCompareResult(): CompareResult | null;
  loadMove(): Promise<MoveReview | null>;
  discardMove(): Promise<void>;
  move(excluded: readonly Tag[], onProgress?: (message: string) => void, sourcePlaylistId?: string): Promise<MoveReview>;
  chooseMoveArtist(artistId: string, choice: ArtistChoice | null): MoveReview;
  createMovePlaylist(artistId: string, playlist: { name: string; tags: readonly Tag[] }): MoveReview | false;
  updateMovePlaylist(key: string, playlist: { name: string; tags: readonly Tag[] }): MoveReview | false;
  removeMovePlaylist(key: string): MoveReview | false;
  confirmMove(onProgress?: (message: string) => void): Promise<CompareResult>;
  retryMove(onProgress?: (message: string) => void): Promise<CompareResult>;
  lastMoveResult(): CompareResult | null;
  stop(): void;
  resume(): void;
  isStopped(): boolean;
  rememberAccount(account: LibraryAccount): void;
  savedAccount(): LibraryAccount | null;
  lastResult(): ApplyResult | null;
  lightLoads(): boolean;
  setLightLoads(on: boolean): void;
  /** False when light loads can open from saved playlists without a separate quota request. */
  needsQuotaCheck(): boolean;
  /** Forgets saved playlists, tracks, genres, and unfinished work. Sign-in and settings stay. */
  clearSavedData(): Promise<void>;
}

const QUOTA_BLOCK_KEY = "genre-box.quota-blocked-at";
const QUOTA_RETRY_KEY = "genre-box.quota-retry-at";
const QUOTA_RETRY_EXACT_KEY = "genre-box.quota-retry-exact";
/** Used when the library hides the real reset time. This quota usually lasts up to a day. */
const QUOTA_ASSUMED_WINDOW_MS = 24 * 60 * 60 * 1000;
const QUOTA_KEYS = [QUOTA_BLOCK_KEY, QUOTA_RETRY_KEY, QUOTA_RETRY_EXACT_KEY];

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
  const reads = cachedLibrary(library, tutorialStorage, () => lightLoads());
  const saved = savedLibrary(library, tutorialStorage);

  function lightLoads(): boolean {
    return tutorialStorage.getItem(LIGHT_LOADS_KEY) !== "0";
  }

  /** While the quota is remembered, jobs read only the copy saved on this device. */
  function jobLibrary() {
    return quotaRetryAt() ? saved : lightLoads() ? reads : library;
  }

  function begin(onProgress?: (message: string) => void) {
    input.activity?.start();
    if (onProgress && input.activity) input.activity.report = onProgress;
  }
  let draft: Draft | null = readDraft(tutorialStorage);
  let compareDraft: CompareDraft | null = readCompare(tutorialStorage);
  let compareItems = new Map<string, LibraryItem[]>();
  let moveDraft: CompareDraft | null = readMove(tutorialStorage);
  let moveItems = new Map<string, LibraryItem[]>();

  function reviewOf(current: CompareDraft): CompareReview {
    return {
      groups: current.groups,
      choices: current.choices,
      creates: current.creates ?? [],
      playlistNames: current.playlistNames ?? current.playlists.map((playlist) => playlist.name),
    };
  }

  function rememberCompare(current: CompareDraft | null) {
    compareDraft = current;
    if (current) tutorialStorage.setItem(COMPARE_KEY, JSON.stringify(current));
    else tutorialStorage.removeItem(COMPARE_KEY);
  }

  function moveReviewOf(current: CompareDraft): MoveReview {
    return {
      ...reviewOf(current),
      destinations: moveDestinations(
        playlistsToCompare(current.playlists, library.tagging.tagsOf, current.excluded),
        library.tagging.tagsOf,
      ),
    };
  }

  async function withSavedArtistTags(groups: readonly CompareGroup[]): Promise<CompareGroup[]> {
    return Promise.all(groups.map(async (group) => {
      const saved = await memory.getArtistSource(library.id, group.artistId);
      return {
        ...group,
        sourceTags: saved?.sourceTags.map((suggestion) => suggestion.tag) ?? [],
      };
    }));
  }

  function rememberMove(current: CompareDraft | null) {
    moveDraft = current;
    if (current) tutorialStorage.setItem(MOVE_KEY, JSON.stringify(current));
    else tutorialStorage.removeItem(MOVE_KEY);
  }

  function keptMoveChoices(
    previous: CompareDraft["choices"],
    groups: readonly CompareGroup[],
    creates: readonly CompareCreate[],
    destinations: readonly { playlistId: string }[],
  ): CompareDraft["choices"] {
    const next: CompareDraft["choices"] = {};
    const allowed = new Set(destinations.map((entry) => entry.playlistId));
    for (const group of groups) {
      const choice = previous[group.artistId];
      if (choice === "skip") next[group.artistId] = "skip";
      else if (choice && (allowed.has(choice) || creates.some((create) => create.key === choice))) {
        next[group.artistId] = choice;
      }
    }
    return next;
  }

  function keptChoices(
    previous: CompareDraft["choices"],
    groups: readonly CompareGroup[],
    creates: readonly CompareCreate[],
  ): CompareDraft["choices"] {
    const next: CompareDraft["choices"] = {};
    for (const group of groups) {
      const choice = previous[group.artistId];
      if (choice === "skip") next[group.artistId] = "skip";
      else if (choice && (group.sides.some((side) => side.playlistId === choice) || creates.some((create) => create.key === choice))) {
        next[group.artistId] = choice;
      }
    }
    return next;
  }

  function createKeys(creates: readonly CompareCreate[] | undefined): Set<string> {
    return new Set((creates ?? []).map((create) => create.key));
  }

  function rememberPrior(
    draft: CompareDraft,
    artistId: string,
    next: ArtistChoice | null,
    creates: readonly CompareCreate[] = draft.creates ?? [],
  ): NonNullable<CompareDraft["priorChoices"]> {
    const priors = { ...(draft.priorChoices ?? {}) };
    const keys = createKeys(creates);
    const current = draft.choices[artistId];
    if (next && keys.has(next)) {
      if (current !== next) {
        priors[artistId] = current && keys.has(current) ? (priors[artistId] ?? null) : (current ?? null);
      }
    } else {
      delete priors[artistId];
    }
    return priors;
  }

  function restoredChoice(
    draft: CompareDraft,
    artistId: string,
    creates: readonly CompareCreate[],
  ): ArtistChoice | undefined {
    const prior = draft.priorChoices?.[artistId];
    if (prior == null) return undefined;
    if (prior === "skip") return "skip";
    const group = draft.groups.find((entry) => entry.artistId === artistId);
    if (group?.sides.some((side) => side.playlistId === prior) || creates.some((create) => create.key === prior) || draft.playlists.some((playlist) => playlist.id === prior)) return prior;
    return undefined;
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
    const excluded = new Set(readExcludedTags(tutorialStorage));
    const blocked = new Set(
      current.playlists
        .filter((playlist) => tagsOf(playlist).some((tag) => excluded.has(tag)))
        .map((playlist) => playlist.id),
    );
    const now = new Date().toISOString();
    for (const group of current.groups) {
      const keep = current.choices[group.artistId];
      if (!keep || keep === "skip" || blocked.has(keep)) continue;
      const created = (current.creates ?? []).find((entry) => entry.key === keep);
      if (created?.tags.some((tag) => excluded.has(tag))) continue;
      const known = new Set(group.sides.map((side) => side.playlistId));
      const destinationId = created ? result.added.find((move) => !known.has(move.playlistId))?.playlistId : keep;
      const moves = movesFor(group, destinationId ?? keep, new Set(current.heldTrackIds ?? []));
      if (moves.add.some((move) => moveFailed(result, "add", move))) continue;
      if (moves.remove.some((move) => moveFailed(result, "remove", move))) continue;
      const destination = destinationId ? byId.get(destinationId) : undefined;
      const destinationTags = created?.tags ?? (destination ? tagsOf(destination) : null);
      if (!destinationTags) continue;
      const previous = await memory.getArtistSource(library.id, group.artistId);
      const keptExcluded = (previous?.playlistTags ?? []).filter((tag) => excluded.has(tag));
      await memory.saveArtistSource({
        providerId: library.id,
        artistId: group.artistId,
        artistName: group.artistName,
        playlistTags: uniqueTags([...destinationTags, ...keptExcluded]),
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

  function writesWithoutExcluded(current: CompareDraft) {
    const banned = new Set(readExcludedTags(tutorialStorage));
    const blocked = new Set(
      current.playlists
        .filter((playlist) => library.tagging.tagsOf(playlist).some((tag) => banned.has(tag)))
        .map((playlist) => playlist.id),
    );
    const creates = (current.creates ?? []).filter((create) => !create.tags.some((tag) => banned.has(tag)));
    const allowedCreates = new Set(creates.map((create) => create.key));
    const plannedCreates = new Set((current.creates ?? []).map((create) => create.key));
    const groups = current.groups.map((group) => ({
      ...group,
      sides: group.sides.filter((side) => !blocked.has(side.playlistId)),
    }));
    const choices = new Map<string, string>();
    for (const [artistId, choice] of Object.entries(current.choices)) {
      if (choice === "skip" || blocked.has(choice)) continue;
      if (plannedCreates.has(choice) && !allowedCreates.has(choice)) continue;
      choices.set(artistId, choice);
    }
    return { groups, choices, creates, blocked };
  }

  async function readHeldIds(
    listed: readonly PlaylistSummary[],
    itemsByPlaylist: Map<string, LibraryItem[]>,
    excluded: readonly Tag[],
    sourcePlaylistId?: string,
  ) {
    const provider = lightLoads() ? reads : library;
    const excludedPlaylists = playlistsWithExcludedTags(listed, library.tagging.tagsOf, excluded, sourcePlaylistId);
    const excludedItems = new Map<string, LibraryItem[]>();
    for (const playlist of excludedPlaylists) {
      const saved = itemsByPlaylist.get(playlist.id);
      const items = saved ? [...saved] : await provider.getItems(playlist.id);
      itemsByPlaylist.set(playlist.id, items);
      excludedItems.set(playlist.id, items);
    }
    const marks = heldMarksFrom(excludedItems);
    const ids = new Set<string>();
    for (const items of itemsByPlaylist.values()) {
      for (const id of heldTrackIds(items, marks)) ids.add(id);
    }
    return ids;
  }

  async function reholdSort(current: Draft) {
    const excluded = readExcludedTags(tutorialStorage);
    const heldPlaylists = playlistsWithExcludedTags(current.playlists, library.tagging.tagsOf, excluded, current.plan.sourcePlaylistId);
    const provider = lightLoads() ? reads : library;
    const items = new Map<string, LibraryItem[]>();
    for (const playlist of heldPlaylists) {
      items.set(playlist.id, await provider.getItems(playlist.id));
    }
    const marks = heldMarksFrom(items);
    const entries = decisionsFromPlan(current.plan).map((entry) => {
      if (entry.item.kind === "track" && isHeldTrack(marks, entry.item)) {
        return { item: entry.item, decision: { status: "skipped" as const, reason: "excluded" as const } };
      }
      if (entry.decision.status === "skipped" && entry.decision.reason === "excluded") {
        return { item: entry.item, decision: { status: "ask" as const, suggestions: [] } };
      }
      return entry;
    });
    rebuild(current, entries, new Map(current.plan.creates.map((create) => [create.key, create.name])));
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
      moveDraft = null;
      moveItems = new Map();
      for (const key of [DRAFT_KEY, COMPARE_KEY, MOVE_KEY, PLAYLIST_CACHE_KEY, PLAYLIST_ITEMS_KEY, ...QUOTA_KEYS]) tutorialStorage.removeItem(key);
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
      dropChangedPlaylistItems(tutorialStorage, fresh);
      return fresh;
    },
    async reloadGenres(playlists, onProgress) {
      begin(onProgress);
      return guarded(() => reloadGenres({
        provider: lightLoads() ? reads : library,
        genres,
        memory,
        playlists,
        onProgress,
        signal: input.activity?.signal,
        reuseSaved: lightLoads(),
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
      forgetPlaylistItems(tutorialStorage);
    },
    async saveArtistGenres(changes) {
      const now = new Date().toISOString();
      for (const change of changes) {
        const previous = await memory.getArtistSource(library.id, change.artistId);
        if (!previous) continue;
        const weights = new Map(previous.sourceTags.map((suggestion) => [suggestion.tag, suggestion.weight]));
        await memory.saveArtistSource({
          ...previous,
          sourceTags: uniqueTags(change.tags).map((tag) => ({ tag, weight: weights.get(tag) ?? 1 })),
          updatedAt: now,
        });
      }
    },
    async addArtist(artist) {
      const artistName = artist.name.trim();
      if (!artistName) return false;
      const file = await memory.exportAll();
      const taken = file.artistSources.some(
        (record) => record.providerId === library.id && record.artistName.trim().toLowerCase() === artistName.toLowerCase(),
      );
      if (taken) return false;
      const tags = uniqueTags(artist.tags.map((tag) => normalizeTag(tag)).filter((tag): tag is Tag => Boolean(tag)));
      await memory.saveArtistSource({
        providerId: library.id,
        artistId: `manual-${crypto.randomUUID()}`,
        artistName,
        playlistTags: [],
        sourceTags: tags.map((tag) => ({ tag, weight: 1 })),
        updatedAt: new Date().toISOString(),
      });
      return true;
    },
    async removeArtist(artistId) {
      const file = await memory.exportAll();
      await memory.replaceAll({
        version: 1,
        artistTags: file.artistTags.filter((record) => record.providerId !== library.id || record.artistId !== artistId),
        groupTags: file.groupTags.filter((record) => record.providerId !== library.id || !record.artistIds.includes(artistId)),
        trackTags: file.trackTags,
        artistSources: file.artistSources.filter((record) => record.providerId !== library.id || record.artistId !== artistId),
      });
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
        provider: jobLibrary(),
        genres,
        memory,
        sourcePlaylistId,
        known: known(),
        onProgress,
        signal: input.activity?.signal,
        excluded: readExcludedTags(tutorialStorage),
      }), !quotaRetryAt());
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
      const coveredKeys = new Set(covered.filter((candidate) => candidate.skipReason !== "excluded").map((candidate) => candidate.key));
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
    async askAgain(rowKey) {
      if (!draft) throw new Error(text.errors.noPlanToUpdate);
      const row = draft.plan.rows.find((candidate) => candidate.key === rowKey);
      if (!row) throw new Error(text.errors.trackNotInPlan);
      if (row.state !== "skipped" || row.skipReason === "excluded") return draft.plan;
      const entries = draft.plan.rows.map((candidate) =>
        candidate.key === rowKey
          ? { item: candidate.item, decision: { status: "ask" as const, suggestions: candidate.suggestions } }
          : decisionsFromPlan({ ...draft!.plan, rows: [candidate] })[0]!,
      );
      return rebuild(draft, entries, new Map(draft.plan.creates.map((create) => [create.key, create.name])));
    },
    async renameCreate(key, name) {
      if (!draft) throw new Error(text.errors.noPlanToUpdate);
      const names = new Map(draft.plan.creates.map((create) => [create.key, create.name]));
      names.set(key, name);
      return rebuild(draft, decisionsFromPlan(draft.plan), names);
    },
    async removeCreate(key) {
      if (!draft) throw new Error(text.errors.noPlanToUpdate);
      const create = draft.plan.creates.find((candidate) => candidate.key === key);
      if (!create) return draft.plan;
      const drop = new Set(create.tags);
      const entries = draft.plan.rows.map((candidate) => {
        const current = decisionsFromPlan({ ...draft!.plan, rows: [candidate] })[0]!;
        if (current.decision.status !== "ready") return current;
        const tags = current.decision.tags.filter((tag) => !drop.has(tag));
        if (tags.length === 0) {
          return { item: candidate.item, decision: { status: "ask" as const, suggestions: candidate.suggestions } };
        }
        return { item: candidate.item, decision: { status: "ready" as const, tags } };
      });
      const names = new Map(
        draft.plan.creates.filter((candidate) => candidate.key !== key).map((candidate) => [candidate.key, candidate.name]),
      );
      return rebuild(draft, entries, names);
    },
    async confirm(onProgress) {
      begin(onProgress);
      if (!draft) throw new Error(text.errors.noPlanToConfirm);
      await reholdSort(draft);
      const outcome = await confirmAndApply({
        provider: lightLoads() ? reads : library,
        plan: draft.plan,
        onProgress,
        signal: input.activity?.signal,
        onResult: (result) => {
          draft!.result = result;
          persist();
        },
      });
      draft.result = outcome.result;
      persist();
      if (outcome.result.stopped?.reason === "quota") rememberQuota(outcome.result.stopped.retryAt ?? null);
      else if (!outcome.result.stopped) clearQuota();
      if (!outcome.result.stopped) {
        await rememberPlaylistTags(draft.plan, draft.playlists);
        const file = await memory.exportAll();
        await memory.replaceAll({ ...file, artistTags: [], groupTags: [], trackTags: [] });
      }
      return outcome.result;
    },
    async retry(onProgress) {
      begin(onProgress);
      if (!draft?.result) throw new Error(text.errors.nothingToRetry);
      await reholdSort(draft);
      const result = draft.result.parts
        ? await continuePlan({
          provider: library,
          plan: draft.plan,
          result: draft.result,
          onProgress,
          signal: input.activity?.signal,
          onResult: (next) => {
            draft!.result = next;
            persist();
          },
        })
        : await retryFailed({
          provider: library,
          plan: draft.plan,
          failed: draft.result.failed.filter((failure) => {
            if (!failure.playlistId) return true;
            const playlist = draft!.playlists.find((entry) => entry.id === failure.playlistId);
            if (!playlist) return true;
            const banned = new Set(readExcludedTags(tutorialStorage));
            return !library.tagging.tagsOf(playlist).some((tag) => banned.has(tag));
          }),
          onProgress,
          signal: input.activity?.signal,
        });
      draft.result = result;
      persist();
      if (result.stopped?.reason === "quota") rememberQuota(result.stopped.retryAt ?? null);
      else if (!result.stopped) clearQuota();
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
      const savedOnly = Boolean(quotaRetryAt());
      const provider = jobLibrary();
      let listed = savedOnly ? null : readPlaylistCache(tutorialStorage);
      if (!listed) {
        listed = await guarded(() => provider.listPlaylists(), !savedOnly);
        if (!savedOnly && listed.length > 0) writePlaylistCache(tutorialStorage, listed);
      }
      const included = playlistsToCompare(listed, library.tagging.tagsOf, excluded);
      const knownItems = savedOnly || lightLoads()
        ? new Map([...itemsByPlaylist(tutorialStorage, included), ...compareItems])
        : compareItems;
      const knownPlaylists = savedOnly || lightLoads()
        ? (readPlaylistCache(tutorialStorage) ?? compareDraft?.playlists ?? [])
        : (compareDraft?.playlists ?? []);
      const read = await guarded(() => readCompared({
        provider,
        playlists: included,
        knownPlaylists,
        knownItems,
        onProgress,
        signal: input.activity?.signal,
      }), !savedOnly);
      for (const [id, items] of compareItems) {
        if (!read.itemsByPlaylist.has(id)) read.itemsByPlaylist.set(id, items);
      }
      compareItems = read.itemsByPlaylist;
      const held = await readHeldIds(listed, compareItems, excluded);
      const groups = withHeldTracks(read.groups, held);
      const creates = compareDraft?.creates ?? [];
      const next: CompareDraft = {
        excluded: [...excluded],
        playlists: read.playlists,
        groups,
        choices: keptChoices(compareDraft?.choices ?? {}, groups, creates),
        priorChoices: compareDraft?.priorChoices,
        creates,
        playlistNames: listed.map((playlist) => playlist.name),
        heldTrackIds: [...held],
        result: null,
      };
      rememberCompare(next);
      return reviewOf(next);
    },
    chooseArtist(artistId, choice) {
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const choices = { ...compareDraft.choices };
      const priorChoices = rememberPrior(compareDraft, artistId, choice);
      if (choice === null) delete choices[artistId];
      else choices[artistId] = choice;
      compareDraft = { ...compareDraft, choices, priorChoices, result: null };
      rememberCompare(compareDraft);
      return reviewOf(compareDraft);
    },
    createComparePlaylist(artistId, playlist) {
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const name = playlist.name.trim();
      if (!name) return false;
      const names = compareDraft.playlistNames ?? compareDraft.playlists.map((entry) => entry.name);
      if (names.some((entry) => samePlaylistName(entry, name))) return false;
      const tags = uniqueTags(playlist.tags.map((tag) => normalizeTag(tag)).filter((tag): tag is Tag => Boolean(tag)));
      const existing = (compareDraft.creates ?? []).find((entry) => samePlaylistName(entry.name, name));
      const key = existing?.key ?? `create-${crypto.randomUUID()}`;
      const creates = existing
        ? (compareDraft.creates ?? []).map((entry) => entry.key === key ? { ...entry, tags: uniqueTags([...entry.tags, ...tags]) } : entry)
        : [...(compareDraft.creates ?? []), { key, name, tags }];
      compareDraft = {
        ...compareDraft,
        creates,
        priorChoices: rememberPrior(compareDraft, artistId, key, creates),
        choices: { ...compareDraft.choices, [artistId]: key },
        result: null,
      };
      rememberCompare(compareDraft);
      return reviewOf(compareDraft);
    },
    updateComparePlaylist(key, playlist) {
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const name = playlist.name.trim();
      if (!name) return false;
      const creates = compareDraft.creates ?? [];
      if (!creates.some((entry) => entry.key === key)) return false;
      const names = compareDraft.playlistNames ?? compareDraft.playlists.map((entry) => entry.name);
      if (names.some((entry) => samePlaylistName(entry, name))) return false;
      if (creates.some((entry) => entry.key !== key && samePlaylistName(entry.name, name))) return false;
      const tags = uniqueTags(playlist.tags.map((tag) => normalizeTag(tag)).filter((tag): tag is Tag => Boolean(tag)));
      compareDraft = {
        ...compareDraft,
        creates: creates.map((entry) => entry.key === key ? { ...entry, name, tags } : entry),
        result: null,
      };
      rememberCompare(compareDraft);
      return reviewOf(compareDraft);
    },
    removeComparePlaylist(key) {
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const creates = compareDraft.creates ?? [];
      if (!creates.some((entry) => entry.key === key)) return false;
      const remaining = creates.filter((entry) => entry.key !== key);
      const choices = { ...compareDraft.choices };
      const priorChoices = { ...(compareDraft.priorChoices ?? {}) };
      for (const [artistId, choice] of Object.entries(choices)) {
        if (choice !== key) continue;
        const restored = restoredChoice(compareDraft, artistId, remaining);
        delete priorChoices[artistId];
        if (restored) choices[artistId] = restored;
        else delete choices[artistId];
      }
      compareDraft = { ...compareDraft, creates: remaining, choices, priorChoices, result: null };
      rememberCompare(compareDraft);
      return reviewOf(compareDraft);
    },
    async confirmCompare(onProgress) {
      begin(onProgress);
      if (!compareDraft) throw new Error(text.errors.noCompareToUpdate);
      const writes = writesWithoutExcluded(compareDraft);
      const listed = readPlaylistCache(tutorialStorage) ?? await (lightLoads() ? reads : library).listPlaylists();
      if (compareItems.size === 0) {
        for (const playlist of compareDraft.playlists) {
          compareItems.set(playlist.id, await (lightLoads() ? reads : library).getItems(playlist.id));
        }
      }
      const held = await readHeldIds(listed, compareItems, readExcludedTags(tutorialStorage));
      compareDraft = { ...compareDraft, groups: withHeldTracks(compareDraft.groups, held), heldTrackIds: [...held] };
      const outcome = await confirmCompare({
        provider: lightLoads() ? reads : library,
        groups: writes.groups,
        choices: writes.choices,
        creates: writes.creates,
        heldTrackIds: held,
        onProgress,
        signal: input.activity?.signal,
        onResult: (result) => {
          compareDraft = { ...compareDraft!, result };
          rememberCompare(compareDraft);
        },
      });
      compareDraft = { ...compareDraft, result: outcome.result };
      rememberCompare(compareDraft);
      if (outcome.result.stopped?.reason === "quota") rememberQuota(outcome.result.stopped.retryAt ?? null);
      else if (!outcome.result.stopped) clearQuota();
      if (!outcome.result.stopped) await rememberComparePlaylistTags(compareDraft, outcome.result);
      return outcome.result;
    },
    async retryCompare(onProgress) {
      begin(onProgress);
      if (!compareDraft?.result) throw new Error(text.errors.nothingToRetry);
      const writes = writesWithoutExcluded(compareDraft);
      const listed = readPlaylistCache(tutorialStorage) ?? await library.listPlaylists();
      if (compareItems.size === 0) {
        for (const playlist of compareDraft.playlists) {
          compareItems.set(playlist.id, await library.getItems(playlist.id));
        }
      }
      const held = await readHeldIds(listed, compareItems, readExcludedTags(tutorialStorage));
      const result = compareDraft.result.parts
        ? await continueCompare({
          provider: library,
          groups: writes.groups,
          choices: writes.choices,
          creates: writes.creates,
          heldTrackIds: held,
          result: compareDraft.result,
          onProgress,
          signal: input.activity?.signal,
          onResult: (next) => {
            compareDraft = { ...compareDraft!, result: next };
            rememberCompare(compareDraft);
          },
        })
        : await retryCompare({
          provider: library,
          failed: compareDraft.result.failed
            .filter((failure) => !writes.blocked.has(failure.playlistId))
            .map((failure) => ({ ...failure, trackIds: failure.trackIds.filter((id) => !held.has(id)) }))
            .filter((failure) => failure.trackIds.length > 0),
          onProgress,
          signal: input.activity?.signal,
        });
      compareDraft = { ...compareDraft, result };
      rememberCompare(compareDraft);
      if (result.stopped?.reason === "quota") rememberQuota(result.stopped.retryAt ?? null);
      else if (!result.stopped) clearQuota();
      if (!result.stopped) await rememberComparePlaylistTags(compareDraft, result);
      return result;
    },
    lastCompareResult: () => compareDraft?.result ?? null,
    async loadMove() {
      moveDraft = readMove(tutorialStorage);
      if (!moveDraft) return null;
      moveDraft = { ...moveDraft, groups: await withSavedArtistTags(moveDraft.groups) };
      rememberMove(moveDraft);
      return moveReviewOf(moveDraft);
    },
    async discardMove() {
      moveItems = new Map();
      rememberMove(null);
    },
    async move(excluded, onProgress, sourcePlaylistId) {
      begin(onProgress);
      const savedOnly = Boolean(quotaRetryAt());
      const provider = jobLibrary();
      let listed = savedOnly ? null : readPlaylistCache(tutorialStorage);
      if (!listed) {
        listed = await guarded(() => provider.listPlaylists(), !savedOnly);
        if (!savedOnly && listed.length > 0) writePlaylistCache(tutorialStorage, listed);
      }
      const tagged = playlistsToCompare(listed, library.tagging.tagsOf, excluded);
      const source = sourcePlaylistId
        ? listed.find((playlist) => playlist.id === sourcePlaylistId && isUserPlaylist(playlist))
        : undefined;
      const included = source && !tagged.some((playlist) => playlist.id === source.id) ? [...tagged, source] : tagged;
      const knownItems = savedOnly || lightLoads()
        ? new Map([...itemsByPlaylist(tutorialStorage, included), ...moveItems])
        : moveItems;
      const knownPlaylists = savedOnly || lightLoads()
        ? (readPlaylistCache(tutorialStorage) ?? moveDraft?.playlists ?? [])
        : (moveDraft?.playlists ?? []);
      const read = await guarded(() => readCompared({
        provider,
        playlists: included,
        knownPlaylists,
        knownItems,
        onProgress,
        signal: input.activity?.signal,
        groupsFrom: (playlists, items) => findMoveArtists(playlists, items, library.tagging.tagsOf),
      }), !savedOnly);
      for (const [id, items] of moveItems) {
        if (!read.itemsByPlaylist.has(id)) read.itemsByPlaylist.set(id, items);
      }
      moveItems = read.itemsByPlaylist;
      const held = await readHeldIds(listed, moveItems, excluded, source?.id);
      const found = source
        ? read.groups.filter((group) => group.sides.some((side) => side.playlistId === source.id))
        : read.groups;
      const groups = await withSavedArtistTags(withHeldTracks(found, held));
      const creates = moveDraft?.creates ?? [];
      const destinations = moveDestinations(
        playlistsToCompare(read.playlists, library.tagging.tagsOf, excluded),
        library.tagging.tagsOf,
      );
      const next: CompareDraft = {
        excluded: [...excluded],
        playlists: read.playlists,
        groups,
        choices: keptMoveChoices(moveDraft?.choices ?? {}, groups, creates, destinations),
        priorChoices: moveDraft?.priorChoices,
        creates,
        playlistNames: listed.map((playlist) => playlist.name),
        heldTrackIds: [...held],
        sourcePlaylistId: source?.id,
        result: null,
      };
      rememberMove(next);
      return moveReviewOf(next);
    },
    chooseMoveArtist(artistId, choice) {
      if (!moveDraft) throw new Error(text.errors.noMoveToUpdate);
      const choices = { ...moveDraft.choices };
      const priorChoices = rememberPrior(moveDraft, artistId, choice);
      if (choice === null) delete choices[artistId];
      else choices[artistId] = choice;
      moveDraft = { ...moveDraft, choices, priorChoices, result: null };
      rememberMove(moveDraft);
      return moveReviewOf(moveDraft);
    },
    createMovePlaylist(artistId, playlist) {
      if (!moveDraft) throw new Error(text.errors.noMoveToUpdate);
      const name = playlist.name.trim();
      if (!name) return false;
      const names = moveDraft.playlistNames ?? moveDraft.playlists.map((entry) => entry.name);
      if (names.some((entry) => samePlaylistName(entry, name))) return false;
      const tags = uniqueTags(playlist.tags.map((tag) => normalizeTag(tag)).filter((tag): tag is Tag => Boolean(tag)));
      const existing = (moveDraft.creates ?? []).find((entry) => samePlaylistName(entry.name, name));
      const key = existing?.key ?? `create-${crypto.randomUUID()}`;
      const creates = existing
        ? (moveDraft.creates ?? []).map((entry) => entry.key === key ? { ...entry, tags: uniqueTags([...entry.tags, ...tags]) } : entry)
        : [...(moveDraft.creates ?? []), { key, name, tags }];
      moveDraft = {
        ...moveDraft,
        creates,
        priorChoices: rememberPrior(moveDraft, artistId, key, creates),
        choices: { ...moveDraft.choices, [artistId]: key },
        result: null,
      };
      rememberMove(moveDraft);
      return moveReviewOf(moveDraft);
    },
    updateMovePlaylist(key, playlist) {
      if (!moveDraft) throw new Error(text.errors.noMoveToUpdate);
      const name = playlist.name.trim();
      if (!name) return false;
      const creates = moveDraft.creates ?? [];
      if (!creates.some((entry) => entry.key === key)) return false;
      const names = moveDraft.playlistNames ?? moveDraft.playlists.map((entry) => entry.name);
      if (names.some((entry) => samePlaylistName(entry, name))) return false;
      if (creates.some((entry) => entry.key !== key && samePlaylistName(entry.name, name))) return false;
      const tags = uniqueTags(playlist.tags.map((tag) => normalizeTag(tag)).filter((tag): tag is Tag => Boolean(tag)));
      moveDraft = {
        ...moveDraft,
        creates: creates.map((entry) => entry.key === key ? { ...entry, name, tags } : entry),
        result: null,
      };
      rememberMove(moveDraft);
      return moveReviewOf(moveDraft);
    },
    removeMovePlaylist(key) {
      if (!moveDraft) throw new Error(text.errors.noMoveToUpdate);
      const creates = moveDraft.creates ?? [];
      if (!creates.some((entry) => entry.key === key)) return false;
      const remaining = creates.filter((entry) => entry.key !== key);
      const choices = { ...moveDraft.choices };
      const priorChoices = { ...(moveDraft.priorChoices ?? {}) };
      for (const [artistId, choice] of Object.entries(choices)) {
        if (choice !== key) continue;
        const restored = restoredChoice(moveDraft, artistId, remaining);
        delete priorChoices[artistId];
        if (restored) choices[artistId] = restored;
        else delete choices[artistId];
      }
      moveDraft = { ...moveDraft, creates: remaining, choices, priorChoices, result: null };
      rememberMove(moveDraft);
      return moveReviewOf(moveDraft);
    },
    async confirmMove(onProgress) {
      begin(onProgress);
      if (!moveDraft) throw new Error(text.errors.noMoveToUpdate);
      const writes = writesWithoutExcluded(moveDraft);
      const listed = readPlaylistCache(tutorialStorage) ?? await (lightLoads() ? reads : library).listPlaylists();
      if (moveItems.size === 0) {
        for (const playlist of moveDraft.playlists) {
          moveItems.set(playlist.id, await (lightLoads() ? reads : library).getItems(playlist.id));
        }
      }
      const held = await readHeldIds(listed, moveItems, readExcludedTags(tutorialStorage), moveDraft.sourcePlaylistId);
      moveDraft = { ...moveDraft, groups: withHeldTracks(moveDraft.groups, held), heldTrackIds: [...held] };
      const outcome = await confirmCompare({
        provider: lightLoads() ? reads : library,
        groups: writes.groups,
        choices: writes.choices,
        creates: writes.creates,
        heldTrackIds: held,
        onProgress,
        signal: input.activity?.signal,
        onResult: (result) => {
          moveDraft = { ...moveDraft!, result };
          rememberMove(moveDraft);
        },
      });
      moveDraft = { ...moveDraft, result: outcome.result };
      rememberMove(moveDraft);
      if (outcome.result.stopped?.reason === "quota") rememberQuota(outcome.result.stopped.retryAt ?? null);
      else if (!outcome.result.stopped) clearQuota();
      if (!outcome.result.stopped) await rememberComparePlaylistTags(moveDraft, outcome.result);
      return outcome.result;
    },
    async retryMove(onProgress) {
      begin(onProgress);
      if (!moveDraft?.result) throw new Error(text.errors.nothingToRetry);
      const writes = writesWithoutExcluded(moveDraft);
      const listed = readPlaylistCache(tutorialStorage) ?? await library.listPlaylists();
      if (moveItems.size === 0) {
        for (const playlist of moveDraft.playlists) {
          moveItems.set(playlist.id, await library.getItems(playlist.id));
        }
      }
      const held = await readHeldIds(listed, moveItems, readExcludedTags(tutorialStorage), moveDraft.sourcePlaylistId);
      const result = moveDraft.result.parts
        ? await continueCompare({
          provider: library,
          groups: writes.groups,
          choices: writes.choices,
          creates: writes.creates,
          heldTrackIds: held,
          result: moveDraft.result,
          onProgress,
          signal: input.activity?.signal,
          onResult: (next) => {
            moveDraft = { ...moveDraft!, result: next };
            rememberMove(moveDraft);
          },
        })
        : await retryCompare({
          provider: library,
          failed: moveDraft.result.failed
            .filter((failure) => !writes.blocked.has(failure.playlistId))
            .map((failure) => ({ ...failure, trackIds: failure.trackIds.filter((id) => !held.has(id)) }))
            .filter((failure) => failure.trackIds.length > 0),
          onProgress,
          signal: input.activity?.signal,
        });
      moveDraft = { ...moveDraft, result };
      rememberMove(moveDraft);
      if (result.stopped?.reason === "quota") rememberQuota(result.stopped.retryAt ?? null);
      else if (!result.stopped) clearQuota();
      if (!result.stopped) await rememberComparePlaylistTags(moveDraft, result);
      return result;
    },
    lastMoveResult: () => moveDraft?.result ?? null,
    lightLoads,
    setLightLoads(on) {
      tutorialStorage.setItem(LIGHT_LOADS_KEY, on ? "1" : "0");
    },
    needsQuotaCheck() {
      if (!lightLoads()) return true;
      if (quotaBlockedAt()) return true;
      return readPlaylistCache(tutorialStorage) === null;
    },
    async clearSavedData() {
      draft = null;
      compareDraft = null;
      compareItems = new Map();
      moveDraft = null;
      moveItems = new Map();
      await memory.replaceAll({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [] });
      for (const key of [
        DRAFT_KEY,
        COMPARE_KEY,
        MOVE_KEY,
        PLAYLIST_CACHE_KEY,
        PLAYLIST_ITEMS_KEY,
        EXCLUDED_KEY,
        LEGACY_EXCLUDED_KEY,
        ...QUOTA_KEYS,
      ]) {
        tutorialStorage.removeItem(key);
      }
    },
  };
}

interface CompareDraft {
  excluded: Tag[];
  playlists: PlaylistSummary[];
  groups: CompareGroup[];
  choices: Record<string, ArtistChoice>;
  priorChoices?: Record<string, ArtistChoice | null>;
  creates?: CompareCreate[];
  playlistNames?: string[];
  heldTrackIds?: string[];
  sourcePlaylistId?: string;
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

function readMove(storage: Storage): CompareDraft | null {
  const raw = storage.getItem(MOVE_KEY);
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
