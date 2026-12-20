import { EXCLUDED_KEY, LEGACY_EXCLUDED_KEY } from "../preferences/keys";
import { normalizeTag, uniqueTags, type Tag } from "../tags/normalize";

function parseTags(raw: string | null): Tag[] {
  try {
    const value = JSON.parse(raw ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return uniqueTags(value.flatMap((entry) => (typeof entry === "string" ? [normalizeTag(entry)] : [])).filter((tag): tag is Tag => tag !== null));
  } catch {
    return [];
  }
}

export function readExcludedTags(storage: Storage): Tag[] {
  const current = storage.getItem(EXCLUDED_KEY);
  if (current !== null) return parseTags(current);
  return parseTags(storage.getItem(LEGACY_EXCLUDED_KEY));
}

export function writeExcludedTags(storage: Storage, tags: readonly Tag[]): void {
  storage.setItem(EXCLUDED_KEY, JSON.stringify(uniqueTags(tags)));
  storage.removeItem(LEGACY_EXCLUDED_KEY);
}
