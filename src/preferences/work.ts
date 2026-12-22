import { readExcludedTags, writeExcludedTags } from "../compare/excluded";
import type { LibrarySetup } from "../library/types";
import { COMPARE_KEY, DRAFT_KEY, LAYOUT_KEY, LIGHT_LOADS_KEY, MOVE_KEY, PLAYLIST_CACHE_KEY, TUTORIAL_KEY } from "./keys";

/** One settings section that can store a key or an id. */
export type SetupSection = Pick<LibrarySetup, "label" | "fields" | "getValue" | "setValue">;

/**
 * Everything besides the tag records that lets someone continue on another device:
 * the keys, the compare tags, the list layout, and any sort or compare still open.
 */
export interface SavedWork {
  setup: Record<string, Record<string, string>>;
  excludedTags: string[];
  playlistLayout: "list" | "grid" | null;
  howItWorksSeen: boolean;
  draft: unknown;
  compare: unknown;
  move: unknown;
  playlists: unknown;
  lightLoads: boolean;
}

function readJson(storage: Storage, key: string): unknown {
  const raw = storage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage, key: string, value: unknown) {
  if (value === null) storage.removeItem(key);
  else storage.setItem(key, JSON.stringify(value));
}

export function readSavedWork(storage: Storage, sections: readonly SetupSection[]): SavedWork {
  const layout = storage.getItem(LAYOUT_KEY);
  return {
    setup: Object.fromEntries(
      sections.map((section) => [
        section.label,
        Object.fromEntries(section.fields.map((field) => [field.id, section.getValue(field.id)])),
      ]),
    ),
    excludedTags: readExcludedTags(storage),
    playlistLayout: layout === "list" || layout === "grid" ? layout : null,
    howItWorksSeen: storage.getItem(TUTORIAL_KEY) === "1",
    draft: readJson(storage, DRAFT_KEY),
    compare: readJson(storage, COMPARE_KEY),
    move: readJson(storage, MOVE_KEY),
    playlists: readJson(storage, PLAYLIST_CACHE_KEY),
    lightLoads: storage.getItem(LIGHT_LOADS_KEY) !== "0",
  };
}

export function writeSavedWork(storage: Storage, work: SavedWork, sections: readonly SetupSection[]) {
  for (const section of sections) {
    const saved = work.setup[section.label];
    if (!saved) continue;
    for (const field of section.fields) {
      if (typeof saved[field.id] === "string") section.setValue(field.id, saved[field.id]);
    }
  }
  writeExcludedTags(storage, work.excludedTags);
  if (work.playlistLayout) storage.setItem(LAYOUT_KEY, work.playlistLayout);
  else storage.removeItem(LAYOUT_KEY);
  if (work.howItWorksSeen) storage.setItem(TUTORIAL_KEY, "1");
  else storage.removeItem(TUTORIAL_KEY);
  writeJson(storage, DRAFT_KEY, work.draft);
  writeJson(storage, COMPARE_KEY, work.compare);
  writeJson(storage, MOVE_KEY, work.move ?? null);
  writeJson(storage, PLAYLIST_CACHE_KEY, work.playlists);
  storage.setItem(LIGHT_LOADS_KEY, work.lightLoads ? "1" : "0");
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every((entry) => typeof entry === "string");
}

/** Reads the optional work block. A file from before this block existed has none. */
export function parseSavedWork(value: unknown): SavedWork | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const work = value as Partial<SavedWork>;
  const setupEntries = work.setup && typeof work.setup === "object" && !Array.isArray(work.setup) ? Object.entries(work.setup) : null;
  if (!setupEntries || !setupEntries.every(([, fields]) => isStringRecord(fields))) return undefined;
  if (!Array.isArray(work.excludedTags) || work.excludedTags.some((tag) => typeof tag !== "string")) return undefined;
  if (work.playlistLayout !== null && work.playlistLayout !== "list" && work.playlistLayout !== "grid") return undefined;
  if (typeof work.howItWorksSeen !== "boolean") return undefined;
  if (work.lightLoads !== undefined && typeof work.lightLoads !== "boolean") return undefined;
  return {
    setup: Object.fromEntries(setupEntries) as Record<string, Record<string, string>>,
    excludedTags: work.excludedTags,
    playlistLayout: work.playlistLayout,
    howItWorksSeen: work.howItWorksSeen,
    draft: work.draft ?? null,
    compare: work.compare ?? null,
    move: work.move ?? null,
    playlists: work.playlists ?? null,
    lightLoads: work.lightLoads !== false,
  };
}
