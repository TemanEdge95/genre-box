import { parseSavedWork } from "../preferences/work";
import { text } from "../text";
import type { MemoryFile } from "./types";

export function parseMemoryFile(value: unknown): MemoryFile {
  if (!value || typeof value !== "object") throw new Error(text.errors.notMemoryFile);
  const file = value as Partial<MemoryFile>;
  if (
    file.version !== 1 ||
    !Array.isArray(file.artistTags) ||
    !Array.isArray(file.groupTags) ||
    !Array.isArray(file.trackTags) ||
    (file.artistSources !== undefined && !Array.isArray(file.artistSources))
  ) {
    throw new Error(text.errors.notMemoryFile);
  }
  const preferences = parseSavedWork(file.preferences);
  if (file.preferences !== undefined && !preferences) throw new Error(text.errors.notMemoryFile);
  return {
    version: 1,
    artistTags: file.artistTags,
    groupTags: file.groupTags,
    trackTags: file.trackTags,
    artistSources: file.artistSources ?? [],
    ...(preferences ? { preferences } : {}),
  };
}
