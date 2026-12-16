import type { GenreSuggestion } from "../types";
import { normalizeTag } from "../../tags/normalize";

export const NON_GENRE_TAGS = new Set([
  "#seen_live",
  "#favorites",
  "#favourites",
  "#favorite",
  "#favourite",
  "#awesome",
  "#all",
  "#spotify",
  "#under_2000_listeners",
  "#check_this",
]);

export function mapTopTags(payload: unknown): GenreSuggestion[] {
  if (!payload || typeof payload !== "object" || !("toptags" in payload)) return [];
  const raw = (payload as { toptags?: { tag?: unknown } }).toptags?.tag;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const weights = new Map<string, number>();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const name = "name" in entry ? String(entry.name) : "";
    const count = "count" in entry ? Number(entry.count) : 0;
    const tag = normalizeTag(name);
    if (!tag || NON_GENRE_TAGS.has(tag)) continue;
    weights.set(tag, (weights.get(tag) ?? 0) + (Number.isFinite(count) ? count : 0));
  }
  return [...weights.entries()].map(([tag, weight]) => ({ tag, weight }));
}
