import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openPersistentStorage } from "../../src/app/persistent-storage";
import { DRAFT_KEY, PLAYLIST_ITEMS_KEY, PLAYLIST_CACHE_KEY } from "../../src/preferences/keys";

const opened: Array<Awaited<ReturnType<typeof openPersistentStorage>>> = [];

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(key) { return data.get(String(key)) ?? null; },
    key(index) { return [...data.keys()][index] ?? null; },
    removeItem(key) { data.delete(String(key)); },
    setItem(key, value) { data.set(String(key), String(value)); },
  };
}

afterEach(async () => {
  for (const storage of opened.splice(0)) storage.close();
  const { deleteDB } = await import("idb");
  await deleteDB("genre-box");
});

describe("persistent app storage", () => {
  it("migrates legacy values into IndexedDB and removes the legacy copies", async () => {
    const legacy = memoryStorage();
    const draft = JSON.stringify({ plan: { rows: [{ item: { name: "A" } }] } });
    legacy.setItem(DRAFT_KEY, draft);
    legacy.setItem("genre-box.theme", "dark");

    const storage = await openPersistentStorage(legacy);\n    opened.push(storage);
    expect(storage.getItem(DRAFT_KEY)).toBe(draft);
    expect(legacy.getItem(DRAFT_KEY)).toBeNull();
    expect(storage.getItem("genre-box.theme")).toBe("dark");
    await storage.flush();

    const reopened = await openPersistentStorage(legacy);\n    opened.push(reopened);
    expect(reopened.getItem(DRAFT_KEY)).toBe(draft);
    storage.close();
    reopened.close();
  });

  it("stores large playlist caches without writing them to localStorage", async () => {
    const legacy = memoryStorage();
    const storage = await openPersistentStorage(legacy);\n    opened.push(storage);
    const cache = JSON.stringify({ playlist: { revision: "1", items: Array.from({ length: 1000 }, (_, i) => ({ id: String(i), name: "x".repeat(1000) })) } });

    storage.setItem(PLAYLIST_ITEMS_KEY, cache);
    storage.setItem(PLAYLIST_CACHE_KEY, JSON.stringify([{ id: "playlist-1" }]));
    await storage.flush();

    expect(storage.getItem(PLAYLIST_ITEMS_KEY)).toBe(cache);
    expect(legacy.getItem(PLAYLIST_ITEMS_KEY)).toBeNull();
    const reopened = await openPersistentStorage(legacy);\n    opened.push(reopened);
    expect(reopened.getItem(PLAYLIST_ITEMS_KEY)).toBe(cache);
    storage.close();
    reopened.close();
  });


});


  it("reports an IndexedDB write failure instead of silently claiming persistence", async () => {
    const legacy = memoryStorage();
    const report = vi.fn();
    const storage = await openPersistentStorage(legacy, report);
    opened.push(storage);

    // A closed IDB connection deterministically rejects the queued write.
    storage.close();
    storage.setItem(DRAFT_KEY, "draft that cannot be persisted");

    await expect(storage.flush()).rejects.toBeTruthy();
    expect(storage.persistenceError).toBeTruthy();
    expect(report).toHaveBeenCalled();
  });
\n});\n