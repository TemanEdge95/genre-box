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

export interface MemoryFile {
  version: 1;
  artistTags: ArtistTagRecord[];
  groupTags: GroupTagRecord[];
  trackTags: TrackTagRecord[];
}

export interface TagMemory {
  getArtist(providerId: string, artistId: string): Promise<ArtistTagRecord | null>;
  getGroup(providerId: string, artistIds: readonly string[]): Promise<GroupTagRecord | null>;
  getTrack(providerId: string, trackId: string): Promise<TrackTagRecord | null>;
  saveArtist(record: ArtistTagRecord): Promise<void>;
  saveGroup(record: GroupTagRecord): Promise<void>;
  saveTrack(record: TrackTagRecord): Promise<void>;
  replaceAll(file: MemoryFile): Promise<void>;
  exportAll(): Promise<MemoryFile>;
}
