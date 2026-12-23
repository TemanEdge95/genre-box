import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { ArtistSourceRecord, ArtistTagRecord, GroupTagRecord, MemoryFile, TagMemory, TrackTagRecord } from "./types";

interface Schema extends DBSchema {
  artistTags: { key: string; value: ArtistTagRecord };
  groupTags: { key: string; value: GroupTagRecord };
  trackTags: { key: string; value: TrackTagRecord };
  artistSources: { key: string; value: ArtistSourceRecord };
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
    async getArtistSource(providerId, artistId) {
      return (await db.get("artistSources", artistKey(providerId, artistId))) ?? null;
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
    async saveArtistSource(record) {
      await db.put("artistSources", record, artistKey(record.providerId, record.artistId));
    },
    async deleteTrack(providerId, trackId) {
      await db.delete("trackTags", trackKey(providerId, trackId));
    },
    async replaceAll(file: MemoryFile) {
      const tx = db.transaction(["artistTags", "groupTags", "trackTags", "artistSources"], "readwrite");
      await Promise.all([
        tx.objectStore("artistTags").clear(),
        tx.objectStore("groupTags").clear(),
        tx.objectStore("trackTags").clear(),
        tx.objectStore("artistSources").clear(),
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
      for (const record of file.artistSources) {
        await tx.objectStore("artistSources").put(record, artistKey(record.providerId, record.artistId));
      }
      await tx.done;
    },
    async exportAll() {
      const [artistTags, groupTags, trackTags, artistSources] = await Promise.all([
        db.getAll("artistTags"),
        db.getAll("groupTags"),
        db.getAll("trackTags"),
        db.getAll("artistSources"),
      ]);
      return { version: 1, artistTags, groupTags, trackTags, artistSources };
    },
  };
}

export async function openMemory(): Promise<TagMemory> {
  const db = await openDB<Schema>("genre-box", 3, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("artistTags")) database.createObjectStore("artistTags");
      if (!database.objectStoreNames.contains("groupTags")) database.createObjectStore("groupTags");
      if (!database.objectStoreNames.contains("trackTags")) database.createObjectStore("trackTags");
      if (!database.objectStoreNames.contains("artistSources")) database.createObjectStore("artistSources");
      if (!database.objectStoreNames.contains("appStorage")) database.createObjectStore("appStorage");
    },
  });
  return memoryFrom(db);
}
