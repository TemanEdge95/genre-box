import type { LibraryItem, PlaylistSummary } from "../library/types";
import { uniqueTags, type Tag } from "../tags/normalize";
import { mainArtistOf } from "../tags/resolve";

/**
 * Tells what a playlist already holds. What is saved for a playlist is a set of marks: the id of
 * each track, a fingerprint of each track's metadata, and the id of the main artist on it. A
 * fingerprint finds the same track under another id, such as a copy of the same release that the
 * library lists twice. The main artist tells which playlists that artist already belongs to.
 *
 * The release is part of the fingerprint. The same song on a single and on an album is not the
 * same track, so it is not skipped. Two copies of the same single are.
 */

/**
 * Present in every set made by `presenceMarks`. A set saved by an earlier version lacks it, or has
 * another number, and is read again: it holds no fingerprints, or no artists.
 */
const VERSION_MARK = "presence:3";

function plain(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Title, artists, release, and length in whole seconds, spelled the same however the library spells
 * the case or the punctuation. Null when the library gives no release, since then a single could not
 * be told from an album.
 */
export function fingerprint(item: LibraryItem): string | null {
  if (item.kind !== "track") return null;
  const title = plain(item.name);
  const album = plain(item.album ?? "");
  const artists = item.artists.map((artist) => plain(artist.name)).filter(Boolean);
  if (!title || !album || artists.length === 0) return null;
  const seconds = item.durationMs ? Math.round(item.durationMs / 1000) : "";
  return JSON.stringify([title, [...new Set(artists)].sort(), album, seconds]);
}

/** What to remember about the tracks of one playlist. */
export function presenceMarks(items: readonly LibraryItem[]): Set<string> {
  const marks = new Set<string>([VERSION_MARK]);
  for (const item of items) {
    if (item.kind !== "track") continue;
    if (item.id) marks.add(item.id);
    const print = fingerprint(item);
    if (print) marks.add(`same:${print}`);
    const main = mainArtistOf(item.artists);
    if (main) marks.add(`${ARTIST_PREFIX}${main.id}`);
  }
  return marks;
}

/** True for marks made by this version. Older saved marks lack fingerprints or artists and must be read again. */
export function hasFingerprints(marks: ReadonlySet<string>): boolean {
  return marks.has(VERSION_MARK);
}

const ARTIST_PREFIX = "artist:";

/**
 * For each artist held by at least one of the tagged playlists, the tags of those playlists put
 * together. An artist in a playlist tagged `#punk_rock` gets `#punk_rock`.
 */
export function tagsByArtist(input: {
  playlists: readonly PlaylistSummary[];
  marks: ReadonlyMap<string, ReadonlySet<string>>;
  tagsOf: (playlist: PlaylistSummary) => Tag[];
}): Map<string, Tag[]> {
  const result = new Map<string, Tag[]>();
  for (const playlist of input.playlists) {
    const tags = input.tagsOf(playlist);
    const marks = input.marks.get(playlist.id);
    if (tags.length === 0 || !marks) continue;
    for (const mark of marks) {
      if (!mark.startsWith(ARTIST_PREFIX)) continue;
      const artistId = mark.slice(ARTIST_PREFIX.length);
      result.set(artistId, uniqueTags([...(result.get(artistId) ?? []), ...tags]));
    }
  }
  return result;
}

export function isPresent(marks: ReadonlySet<string> | undefined, item: LibraryItem): boolean {
  if (!marks) return false;
  if (item.id && marks.has(item.id)) return true;
  const print = fingerprint(item);
  return print !== null && marks.has(`same:${print}`);
}

/** What makes two tracks the same when both are about to be added: their fingerprint, else their id. */
export function identity(item: LibraryItem): string {
  return fingerprint(item) ?? `id:${item.id}`;
}
