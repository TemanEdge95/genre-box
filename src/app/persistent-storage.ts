import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import {
  COMPARE_KEY,
  DRAFT_KEY,
  MOVE_KEY,
  PLAYLIST_CACHE_KEY,
  PLAYLIST_ITEMS_KEY,
} from "../preferences/keys";

const DATABASE_NAME = "genre-box";
const DATABASE_VERSION = 3;
const STORE_NAME = "appStorage";

const PERSISTED_KEYS = [
  DRAFT_KEY,
  COMPARE_KEY,
  MOVE_KEY,
  PLAYLIST_CACHE_KEY,
  PLAYLIST_ITEMS_KEY,
] as const;

type PersistedKey = (typeof PERSISTED_KEYS)[number];

interface AppStorageSchema extends DBSchema {
  appStorage: {
    key: string;
    value: string;
  };
}

export interface PersistentStorage extends Storage {
  /** Waits for all queued IndexedDB writes. Useful for tests and orderly shutdowns. */
  flush(): Promise<void>;
  /** Closes the IndexedDB connection; mainly useful for tests and controlled teardown. */
  close(): void;
  /** Most recent asynchronous persistence error, if any. */
  readonly persistenceError: unknown | null;
}

function isPersistedKey(key: string): key is PersistedKey {
  return (PERSISTED_KEYS as readonly string[]).includes(key);
}

/**
 * Keeps the synchronous Storage interface used by the app while storing large values in
 * IndexedDB. Values are mirrored in memory so existing callers do not need async signatures.
 */
export async function openPersistentStorage(
  legacy: Storage = localStorage,
  onError: (error: unknown) => void = (error) => {
    console.error("Genre Box could not persist local data.", error);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("genre-box:storage-error", { detail: error }));
    }
  },
): Promise<PersistentStorage> {
  const db: IDBPDatabase<AppStorageSchema> = await openDB<AppStorageSchema>(
    DATABASE_NAME,
    DATABASE_VERSION,
    {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME);
        }
      },
    },
  );

  const reportError = (error: unknown) => {
    try { onError(error); } catch (reportingError) { console.error("Genre Box storage error handler failed.", reportingError); }
  };
  const values = new Map<string, string>();
  let lastError: unknown | null = null;
  let writes = Promise.resolve();

  // IndexedDB is authoritative after migration. Do not delete legacy values until the
  // transaction committing their copies has completed successfully.
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);
  const migrated: string[] = [];
  for (const key of PERSISTED_KEYS) {
    const existing = await store.get(key);
    const oldValue = legacy.getItem(key);
    if (existing !== undefined) {
      values.set(key, existing);
      if (oldValue !== null) migrated.push(key);
    } else if (oldValue !== null) {
      await store.put(oldValue, key);
      values.set(key, oldValue);
      migrated.push(key);
    }
  }
  await tx.done;
  for (const key of migrated) {
    try {
      legacy.removeItem(key);
    } catch (error) {
      // The committed IndexedDB copy remains authoritative; a later startup can retry cleanup.
      reportError(error);
    }
  }

  function enqueue(operation: () => Promise<unknown>) {
    writes = writes.then(async () => {
      try {
        await operation();
        lastError = null;
      } catch (error) {
        lastError = error;
        reportError(error);
      }
    });
  }

  const storage: PersistentStorage = {
    get length() {
      let count = 0;
      for (let i = 0; i < legacy.length; i++) {
        const key = legacy.key(i);
        if (key !== null && !isPersistedKey(key)) count++;
      }
      return count + values.size;
    },
    key(index: number) {
      if (!Number.isInteger(index) || index < 0) return null;
      const keys: string[] = [];
      for (let i = 0; i < legacy.length; i++) {
        const key = legacy.key(i);
        if (key !== null && !isPersistedKey(key)) keys.push(key);
      }
      keys.push(...values.keys());
      return keys[index] ?? null;
    },
    getItem(key: string) {
      return isPersistedKey(key) ? values.get(key) ?? null : legacy.getItem(key);
    },
    setItem(key: string, value: string) {
      const stringValue = String(value);
      if (!isPersistedKey(key)) {
        legacy.setItem(key, stringValue);
        return;
      }
      values.set(key, stringValue);
      enqueue(async () => {
        await db.put(STORE_NAME, stringValue, key);
      });
    },
    removeItem(key: string) {
      if (!isPersistedKey(key)) {
        legacy.removeItem(key);
        return;
      }
      values.delete(key);
      enqueue(async () => {
        await db.delete(STORE_NAME, key);
      });
    },
    clear() {
      // Preserve Storage.clear() semantics for non-migrated keys too.
      legacy.clear();
      values.clear();
      enqueue(async () => {
        await db.clear(STORE_NAME);
      });
    },
    async flush() {
      await writes;
      if (lastError !== null) throw lastError;
    },
    close() {
      db.close();
    },
    get persistenceError() {
      return lastError;
    },
  };

  return storage;
}
