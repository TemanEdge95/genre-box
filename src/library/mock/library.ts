import { parseDescriptionTags } from "../../tags/normalize";
import { text } from "../../text";
import type { LibraryAccount, LibraryProvider, LibrarySetup, PlaylistSummary, PlaylistTagging } from "../types";
import { userPlaylists } from "../userPlaylists";
import { mockBrand } from "./brand";
import {
  findTrack,
  readCatalog,
  SIGNED_IN_KEY,
  writeCatalog,
} from "./catalog";

const tagging: PlaylistTagging = {
  get tagPlace() {
    return text.library.tagPlace;
  },
  tagsOf: (playlist) => parseDescriptionTags(playlist.description),
  newPlaylist: ({ name, tags }) => ({
    name,
    description: text.library.newPlaylistDescription(tags),
    isPublic: false,
  }),
};

const WAITS = {
  account: 350,
  connect: 800,
  quota: 400,
  list: 700,
  items: 350,
  write: 450,
  pause: 2000,
};

export function createMockLibrary(deps: {
  storage: Storage;
  sleep: (ms: number) => Promise<void>;
  reload: () => void;
  onRateLimit?: (seconds: number) => void;
}): LibraryProvider & LibrarySetup {
  let catalog = readCatalog(deps.storage);
  let paused = false;

  const signedIn = () => deps.storage.getItem(SIGNED_IN_KEY) === "1";
  const save = () => writeCatalog(deps.storage, catalog);
  const playlistOf = (id: string) => catalog.playlists.find((playlist) => playlist.id === id);

  function touch(playlist: PlaylistSummary) {
    const items = catalog.items[playlist.id] ?? [];
    playlist.trackCount = items.length;
    playlist.revision = String(Number(playlist.revision ?? "1") + 1);
  }

  async function pauseOnce() {
    if (paused) return;
    paused = true;
    deps.onRateLimit?.(WAITS.pause / 1000);
    await deps.sleep(WAITS.pause);
  }

  const library: LibraryProvider & LibrarySetup = {
    id: "mock",
    get label() {
      return text.mock.label;
    },
    tagging,
    brand: mockBrand,
    fields: [],
    details: [{
      get label() {
        return text.mock.label;
      },
      get value() {
        return text.mock.caption;
      },
    }],
    getValue: () => "",
    setValue: () => {},
    isConfigured: () => true,
    async disconnect() {
      deps.storage.removeItem(SIGNED_IN_KEY);
    },
    async connect() {
      await deps.sleep(WAITS.connect);
      deps.storage.setItem(SIGNED_IN_KEY, "1");
      catalog = readCatalog(deps.storage);
      save();
      deps.reload();
    },
    async getAccount(): Promise<LibraryAccount | null> {
      await deps.sleep(WAITS.account);
      if (!signedIn()) return null;
      return { providerId: "mock", providerLabel: text.mock.label, userLabel: text.mock.user };
    },
    async checkQuota() {
      await deps.sleep(WAITS.quota);
    },
    async listPlaylists() {
      await pauseOnce();
      await deps.sleep(WAITS.list);
      catalog = readCatalog(deps.storage);
      return userPlaylists(catalog.playlists.map((playlist) => ({ ...playlist })));
    },
    async getItems(playlistId) {
      await deps.sleep(WAITS.items);
      catalog = readCatalog(deps.storage);
      return (catalog.items[playlistId] ?? []).map((item) => ({
        ...item,
        artists: item.artists.map((artist) => ({ ...artist })),
      }));
    },
    async createPlaylist(input) {
      await deps.sleep(WAITS.write);
      catalog = readCatalog(deps.storage);
      const id = `mock-pl-${catalog.nextPlaylist}`;
      catalog.nextPlaylist += 1;
      const created: PlaylistSummary = {
        id,
        name: input.name,
        description: input.description,
        trackCount: 0,
        canAddTracks: true,
        owned: true,
        revision: "1",
      };
      catalog.playlists.push(created);
      catalog.items[id] = [];
      save();
      return { ...created };
    },
    async addTracks(playlistId, trackIds) {
      await deps.sleep(WAITS.write);
      catalog = readCatalog(deps.storage);
      const playlist = playlistOf(playlistId);
      if (!playlist?.canAddTracks) throw new Error(text.library.addFailed(403));
      const items = catalog.items[playlistId] ?? [];
      for (const trackId of trackIds) {
        if (items.some((item) => item.id === trackId)) continue;
        const found = findTrack(catalog, trackId);
        items.push(found ?? { id: trackId, name: trackId, artists: [], kind: "track" });
      }
      catalog.items[playlistId] = items;
      touch(playlist);
      save();
    },
    async removeTracks(playlistId, trackIds) {
      await deps.sleep(WAITS.write);
      catalog = readCatalog(deps.storage);
      const playlist = playlistOf(playlistId);
      if (!playlist || (playlist.id !== "saved-tracks" && !playlist.canAddTracks)) throw new Error(text.library.removeFailed(403));
      const drop = new Set(trackIds);
      catalog.items[playlistId] = (catalog.items[playlistId] ?? []).filter((item) => !drop.has(item.id));
      touch(playlist);
      save();
    },
  };
  return library;
}
