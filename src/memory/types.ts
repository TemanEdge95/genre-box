import type { GenreSuggestion } from "../genres/types";
import type { SavedWork } from "../preferences/work";
import type { Tag } from "../tags/normalize";

export interface ArtistTagRecord {
  providerId: string;
  artistId: string;
  artistName: string;
  tags: Tag[];
  updatedAt: string;
}

export interface GroupTagRecord {
  providerId: string;
  artistIds: string[];
  tags: Tag[];
  updatedAt: string;
}

export interface TrackTagRecord {
  providerId: string;
  trackId: string;
  tags: Tag[];
  updatedAt: string;
}

/** Genres remembered for an artist so a later sort does not ask the sources again. */
export interface ArtistSourceRecord {
  providerId: string;
  artistId: string;
  artistName: string;
  /** Tags of the playlists that already hold this artist. */
  playlistTags: Tag[];
  /** Every tag a genre source returned, with the weight it gave. */
  sourceTags: GenreSuggestion[];
  updatedAt: string;
}

export interface MemoryFile {
  version: 1;
  artistTags: ArtistTagRecord[];
  groupTags: GroupTagRecord[];
  trackTags: TrackTagRecord[];
  /** Empty on a file saved before genres were remembered. */
  artistSources: ArtistSourceRecord[];
  /**
   * Keys, genres already fetched, and the open sort or compare.
   * Missing on a file saved before the whole working state was included.
   */
  preferences?: SavedWork;
}

export interface TagMemory {
  getArtist(providerId: string, artistId: string): Promise<ArtistTagRecord | null>;
  getGroup(providerId: string, artistIds: readonly string[]): Promise<GroupTagRecord | null>;
  getTrack(providerId: string, trackId: string): Promise<TrackTagRecord | null>;
  getArtistSource(providerId: string, artistId: string): Promise<ArtistSourceRecord | null>;
  saveArtist(record: ArtistTagRecord): Promise<void>;
  saveGroup(record: GroupTagRecord): Promise<void>;
  saveTrack(record: TrackTagRecord): Promise<void>;
  saveArtistSource(record: ArtistSourceRecord): Promise<void>;
  /** Forgets the choice made for one track, so the track follows its artists again. */
  deleteTrack(providerId: string, trackId: string): Promise<void>;
  replaceAll(file: MemoryFile): Promise<void>;
  exportAll(): Promise<MemoryFile>;
}
