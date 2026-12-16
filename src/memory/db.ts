import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { ArtistTagRecord, GroupTagRecord, MemoryFile, TagMemory, TrackTagRecord } from "./types";

interface Schema extends DBSchema {
  artistTags: { key: string; value: ArtistTagRecord };
  groupTags: { key: string; value: GroupTagRecord };
  trackTags: { key: string; value: TrackTagRecord };
}

const artistKey = (providerId: string, artistId: string) => `${providerId}\0${artistId}`;
const groupKey = (providerId: string, artistIds: readonly string[]) =>
  `${providerId}\0${[...new Set(artistIds)].sort().join("\0")}`;
const trackKey = (providerId: string, trackId: string) => `${providerId}\0${trackId}`;

function memoryFrom(db: IDBPDatabase<Schema>): TagMemory {
  return {
    async getArtist(providerId, artistId) {
      return (await db.get("artistTags", artistKey(providerId, artistId))) ?? null;
    },
    async getGroup(providerId, artistIds) {
      return (await db.get("groupTags", groupKey(providerId, artistIds))) ?? null;
    },
    async getTrack(providerId, trackId) {
      return (await db.get("trackTags", trackKey(providerId, trackId))) ?? null;
    },
    async saveArtist(record) {
      await db.put("artistTags", record, artistKey(record.providerId, record.artistId));
    },
    async saveGroup(record) {
      await db.put(
        "groupTags",
        { ...record, artistIds: [...record.artistIds].sort() },
        groupKey(record.providerId, record.artistIds),
      );
    },
    async saveTrack(record) {
      await db.put("trackTags", record, trackKey(record.providerId, record.trackId));
    },
    async replaceAll(file: MemoryFile) {
      const tx = db.transaction(["artistTags", "groupTags", "trackTags"], "readwrite");
      await Promise.all([
        tx.objectStore("artistTags").clear(),
        tx.objectStore("groupTags").clear(),
        tx.objectStore("trackTags").clear(),
      ]);
      for (const record of file.artistTags) {
        await tx.objectStore("artistTags").put(record, artistKey(record.providerId, record.artistId));
      }
      for (const record of file.groupTags) {
        await tx.objectStore("groupTags").put(
          { ...record, artistIds: [...record.artistIds].sort() },
          groupKey(record.providerId, record.artistIds),
        );
      }
      for (const record of file.trackTags) {
        await tx.objectStore("trackTags").put(record, trackKey(record.providerId, record.trackId));
      }
      await tx.done;
    },
    async exportAll() {
      const [artistTags, groupTags, trackTags] = await Promise.all([
        db.getAll("artistTags"),
        db.getAll("groupTags"),
        db.getAll("trackTags"),
      ]);
      return { version: 1, artistTags, groupTags, trackTags };
    },
  };
}

export async function openMemory(): Promise<TagMemory> {
  const db = await openDB<Schema>("genre-box", 1, {
    upgrade(database) {
      database.createObjectStore("artistTags");
      database.createObjectStore("groupTags");
      database.createObjectStore("trackTags");
    },
  });
  return memoryFrom(db);
}
