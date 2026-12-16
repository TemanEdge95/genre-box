export type Tag = string;

export function normalizeTag(input: string): Tag | null {
  let text = input.trim();
  if (text.startsWith("#")) text = text.slice(1);
  text = text.toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  text = text.replace(/_+/g, "_").replace(/^_|_$/g, "");
  if (!text) return null;
  return `#${text}`;
}

export function parseDescriptionTags(description: string): Tag[] {
  const tags: Tag[] = [];
  const seen = new Set<string>();
  for (const match of description.matchAll(/#([A-Za-z0-9_-]+)/g)) {
    const tag = normalizeTag(match[1] ?? "");
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      tags.push(tag);
    }
  }
  return tags;
}

export function playlistNameFromTag(tag: Tag): string {
  return tag
    .slice(1)
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function uniqueTags(tags: readonly Tag[]): Tag[] {
  return [...new Set(tags)].sort();
}

export function sameTags(left: readonly Tag[], right: readonly Tag[]): boolean {
  const a = uniqueTags(left);
  const b = uniqueTags(right);
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}
