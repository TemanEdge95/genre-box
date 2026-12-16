import type { MemoryFile } from "./types";

export function parseMemoryFile(value: unknown): MemoryFile {
  if (!value || typeof value !== "object") throw new Error("This file is not version 1 tag memory.");
  const file = value as Partial<MemoryFile>;
  if (
    file.version !== 1 ||
    !Array.isArray(file.artistTags) ||
    !Array.isArray(file.groupTags) ||
    !Array.isArray(file.trackTags)
  ) {
    throw new Error("This file is not version 1 tag memory.");
  }
  return { version: 1, artistTags: file.artistTags, groupTags: file.groupTags, trackTags: file.trackTags };
}
