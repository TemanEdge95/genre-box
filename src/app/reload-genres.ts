import type { GenreSource, GenreSuggestion } from "../genres/types";
import type { LibraryProvider, PlaylistSummary } from "../library/types";
import type { ArtistSourceRecord, TagMemory } from "../memory/types";
import { isUserPlaylist } from "../library/userPlaylists";
import { uniqueTags, type Tag } from "../tags/normalize";
import { mainArtistOf } from "../tags/resolve";
import { text } from "../text";
import { isAbortError, throwIfAborted } from "./abort";

export interface GenreReload {
  artists: number;
  lookupFailed: number;
}

/**
 * Reads the tagged playlists already loaded, remembers which of those hold each artist,
 * and asks the genre sources once per artist. Untagged playlists are left unread.
 * A later sort reads this instead of asking again.
 */
export async function reloadGenres(input: {
  provider: LibraryProvider;
  genres: GenreSource;
  memory: TagMemory;
  playlists: readonly PlaylistSummary[];
  onProgress?: (message: string) => void;
  signal?: AbortSignal;
  now?: string;
  /** When true, artists that already have a saved record are not asked of the genre sources again. */
  reuseSaved?: boolean;
}): Promise<GenreReload> {
  const report = input.onProgress ?? (() => {});
  const tagsOf = input.provider.tagging.tagsOf;
  const tagged = input.playlists.filter((playlist) => isUserPlaylist(playlist) && tagsOf(playlist).length > 0);
  const artists = new Map<string, { name: string; playlistTags: Tag[] }>();
  for (const [index, playlist] of tagged.entries()) {
    throwIfAborted(input.signal);
    report(text.progress.readingPlaylists(index + 1, tagged.length, playlist.name));
    const tags = tagsOf(playlist);
    const items = await input.provider.getItems(playlist.id);
    for (const item of items) {
      if (item.kind !== "track") continue;
      const artist = mainArtistOf(item.artists);
      if (!artist) continue;
      const current = artists.get(artist.id) ?? { name: artist.name, playlistTags: [] };
      if (tags.length > 0) current.playlistTags = uniqueTags([...current.playlistTags, ...tags]);
      artists.set(artist.id, current);
    }
  }
  const byName = new Map<string, { tags: GenreSuggestion[]; failed: boolean }>();
  let lookupFailed = 0;
  const names: string[] = [];
  for (const [artistId, artist] of artists) {
    if (input.reuseSaved) {
      const previous = await input.memory.getArtistSource(input.provider.id, artistId);
      if (previous) continue;
    }
    if (!names.includes(artist.name)) names.push(artist.name);
  }
  const now = input.now ?? new Date().toISOString();
  let lookedUpCount = 0;
  for (const [artistId, artist] of artists) {
    throwIfAborted(input.signal);
    const previous = await input.memory.getArtistSource(input.provider.id, artistId);
    let sourceTags = previous?.sourceTags ?? [];
    const needsLookup = names.includes(artist.name);
    if (needsLookup && input.genres.isConfigured()) {
      if (!byName.has(artist.name)) {
        lookedUpCount += 1;
        report(text.progress.lookingUpGenres(lookedUpCount, names.length, artist.name));
        try {
          byName.set(artist.name, { tags: await input.genres.getArtistTags(artist.name), failed: false });
        } catch (error) {
          if (isAbortError(error)) throw error;
          byName.set(artist.name, { tags: [], failed: true });
          lookupFailed += 1;
        }
      }
      const lookedUp = byName.get(artist.name);
      if (lookedUp && !lookedUp.failed) sourceTags = lookedUp.tags;
    }
    const record: ArtistSourceRecord = {
      providerId: input.provider.id,
      artistId,
      artistName: artist.name,
      playlistTags: artist.playlistTags,
      sourceTags,
      updatedAt: now,
    };
    await input.memory.saveArtistSource(record);
  }
  return { artists: artists.size, lookupFailed };
}
