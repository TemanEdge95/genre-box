import type { GenreSuggestion } from "../types";
import { normalizeTag } from "../../tags/normalize";

export function mapGenres(payload: unknown): GenreSuggestion[] {
  if (!payload || typeof payload !== "object" || !("genres" in payload)) return [];
  const raw = (payload as { genres?: unknown }).genres;
  const list = Array.isArray(raw) ? raw : [];
  const weights = new Map<string, number>();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const name = "name" in entry ? String(entry.name) : "";
    const count = "count" in entry ? Number(entry.count) : 0;
    const tag = normalizeTag(name);
    if (!tag) continue;
    weights.set(tag, (weights.get(tag) ?? 0) + (Number.isFinite(count) ? count : 0));
  }
  return [...weights.entries()].map(([tag, weight]) => ({ tag, weight }));
}
