import type { ArtistRef, LibraryItem, PlaylistSummary } from "../types";
import { text } from "../../text";

export const CATALOG_KEY = "genre-box.mock.catalog";
export const CATALOG_VERSION = 4;
export const SIGNED_IN_KEY = "genre-box.mock.signed-in";
export const SAVED_TRACKS_ID = "saved-tracks";

export interface MockCatalog {
  version: number;
  nextPlaylist: number;
  playlists: PlaylistSummary[];
  items: Record<string, LibraryItem[]>;
}

const joy: ArtistRef = { id: "joy-division", name: "Joy Division" };
const cure: ArtistRef = { id: "the-cure", name: "The Cure" };
const bauhaus: ArtistRef = { id: "bauhaus", name: "Bauhaus" };
const sisters: ArtistRef = { id: "sisters-of-mercy", name: "Sisters of Mercy" };
const depeche: ArtistRef = { id: "depeche-mode", name: "Depeche Mode" };
const newOrder: ArtistRef = { id: "new-order", name: "New Order" };
const xymox: ArtistRef = { id: "clan-of-xymox", name: "Clan of Xymox" };
const lebanon: ArtistRef = { id: "lebanon-hanover", name: "Lebanon Hanover" };
const harsher: ArtistRef = { id: "boy-harsher", name: "Boy Harsher" };
const molchat: ArtistRef = { id: "molchat-doma", name: "Molchat Doma" };
const shePast: ArtistRef = { id: "she-past-away", name: "She Past Away" };
const trst: ArtistRef = { id: "tr-st", name: "TR/ST" };
const paper: ArtistRef = { id: "paper-route", name: "Paper Route" };
const lost: ArtistRef = { id: "lost-signal", name: "Lost Signal" };
const guest: ArtistRef = { id: "anna-vale", name: "Anna Vale" };

function track(id: string, name: string, artists: ArtistRef[], album: string, durationMs = 214_000): LibraryItem {
  return { id, name, artists, kind: "track", album, durationMs };
}

function playlist(id: string, name: string, description: string, trackCount: number, canAddTracks = true): PlaylistSummary {
  return { id, name, description, trackCount, canAddTracks, owned: id === SAVED_TRACKS_ID || canAddTracks, revision: "1" };
}

export function freshCatalog(): MockCatalog {
  const lateNight: LibraryItem[] = [
    track("joy-1", "Love Will Tear Us Apart", [joy], "Substance", 208_000),
    track("cure-1", "A Forest", [cure], "Seventeen Seconds", 246_000),
    track("bauhaus-1", "Bela Lugosi's Dead", [bauhaus], "In the Flat Field", 572_000),
    track("sisters-1", "Alice", [sisters], "Alice", 213_000),
    track("depeche-1", "Enjoy the Silence", [depeche], "Violator", 252_000),
    track("new-order-1", "Blue Monday", [newOrder], "Power, Corruption & Lies", 448_000),
    track("collab-1", "Transmission", [joy, guest], "Substance", 216_000),
    track("paper-1", "Paper Route", [paper], "Blank Rooms", 198_000),
    track("lost-1", "Lost Signal", [lost], "Static", 187_000),
    track("molchat-1", "Sudno", [molchat], "Etazhi", 223_000),
    track("harsher-1", "Pain", [harsher], "Careful", 241_000),
    track("lebanon-1", "Gallowdance", [lebanon], "Gallowdance", 268_000),
    track("xymox-1", "A Day", [xymox], "Clan of Xymox", 231_000),
    track("she-1", "Rituel", [shePast], "Belirdi Gece", 254_000),
    { id: "episode-1", name: "Night bus conversation", artists: [], kind: "episode" },
    { id: "local-1", name: "Demo from the desk", artists: [joy], kind: "local" },
    track("joy-1", "Love Will Tear Us Apart", [joy], "Substance", 208_000),
    track("trst-1", "Gone", [trst], "TR/ST", 219_000),
  ];
  const postPunk: LibraryItem[] = [
    track("joy-2", "Atmosphere", [joy], "Substance", 249_000),
    track("joy-3", "Disorder", [joy], "Unknown Pleasures", 209_000),
    track("cure-2", "Play for Today", [cure], "Seventeen Seconds", 219_000),
    track("molchat-2", "Toska", [molchat], "Monument", 246_000),
    track("sisters-1", "Alice", [sisters], "Alice", 213_000),
    track("bauhaus-2", "Dark Entries", [bauhaus], "In the Flat Field", 234_000),
  ];
  const darkwave: LibraryItem[] = [
    track("sisters-1", "Alice", [sisters], "Alice", 213_000),
    track("sisters-2", "Marian", [sisters], "First and Last and Always", 306_000),
    track("xymox-2", "A Strange Kind of Love", [xymox], "Medusa", 228_000),
    track("harsher-2", "Lost", [harsher], "Careful", 232_000),
    track("she-2", "Sanri", [shePast], "Belirdi Gece", 247_000),
    track("trst-2", "Iris", [trst], "The Destroyer", 226_000),
  ];
  const coldwave: LibraryItem[] = [
    track("lebanon-2", "Better Than Going Under", [lebanon], "Besides", 241_000),
    track("molchat-3", "Volny", [molchat], "Etazhi", 198_000),
    track("lebanon-3", "Kyiv", [lebanon], "Let It Out", 255_000),
  ];
  const synthNight: LibraryItem[] = [
    track("depeche-2", "Personal Jesus", [depeche], "Violator", 226_000),
    track("new-order-2", "Bizarre Love Triangle", [newOrder], "Brotherhood", 262_000),
    track("trst-3", "Shelter", [trst], "The Destroyer", 238_000),
  ];
  const afterHours: LibraryItem[] = [
    track("cure-3", "Lovesong", [cure], "Disintegration", 209_000),
    track("bauhaus-3", "She's in Parties", [bauhaus], "The Sky's Gone Out", 267_000),
    track("xymox-3", "Michelle", [xymox], "Medusa", 244_000),
  ];
  const liked: LibraryItem[] = [
    track("joy-1", "Love Will Tear Us Apart", [joy], "Substance", 208_000),
    track("molchat-1", "Sudno", [molchat], "Etazhi", 223_000),
    track("cure-1", "A Forest", [cure], "Seventeen Seconds", 246_000),
  ];
  const friend: LibraryItem[] = [
    track("paper-2", "Borrowed Room", [paper], "Blank Rooms", 201_000),
    track("joy-4", "Dead Souls", [joy], "Substance", 291_000),
  ];
  const unsorted: LibraryItem[] = [
    track("harsher-3", "Keep for Later", [harsher], "Careful", 205_000),
    track("paper-3", "Unfiled Demo", [paper], "Blank Rooms", 176_000),
  ];
  const covers: LibraryItem[] = [
    track("new-order-3", "Ceremony", [newOrder], "Substance", 263_000),
  ];
  const gothic: LibraryItem[] = [
    track("bauhaus-4", "Stigmata Martyr", [bauhaus], "In the Flat Field", 221_000),
    track("sisters-3", "Temple of Love", [sisters], "First and Last and Always", 267_000),
  ];
  const newWave: LibraryItem[] = [
    track("depeche-3", "Just Can't Get Enough", [depeche], "Speak & Spell", 224_000),
    track("new-order-4", "Temptation", [newOrder], "Substance", 321_000),
  ];

  const playlists: PlaylistSummary[] = [
    playlist(SAVED_TRACKS_ID, text.library.savedTracks, "", liked.length, false),
    playlist("late-night", "Late Night", "A source playlist with no tags.", lateNight.length),
    playlist("post-punk", "Post-Punk", "Night tracks #post_punk", postPunk.length),
    playlist("darkwave", "Darkwave", "Slow songs #darkwave", darkwave.length),
    playlist("coldwave", "Coldwave", "Cold rooms #cold_wave", coldwave.length),
    playlist("synth-night", "Synth Night", "Analog nights #synth", synthNight.length),
    playlist("after-hours", "After Hours", "Shared tags #darkwave #post_punk", afterHours.length),
    playlist("unsorted", "Unsorted", "No tags yet.", unsorted.length),
    playlist("friend-mix", "Friend's Mix", "Followed, not editable. #post_punk", friend.length, false),
    playlist("covers", "Covers", "Other people's songs #covers", covers.length),
    playlist("gothic", "Gothic", "Dark rooms #gothic_rock", gothic.length),
    playlist("new-wave", "New Wave", "Bright edges #new_wave", newWave.length),
    playlist("road-songs", "Road Songs", "", 0),
    playlist("sunday", "Sunday Morning", "", 0),
    playlist("focus", "Focus", "", 0),
    playlist("commute", "Commute", "", 0),
    playlist("rain", "Rainy Day", "", 0),
    playlist("weekend", "Weekend", "", 0),
    playlist("headphones", "Headphones", "", 0),
    playlist("old-tapes", "Old Tapes", "", 0),
    playlist("night-bus", "Night Bus", "Late rides #darkwave", 0),
    playlist("empty-synth", "Empty Synth", "Nothing filed yet #synth", 0),
    playlist("kitchen", "Kitchen", "", 0),
    playlist("vinyl", "Vinyl Finds", "", 0),
    playlist("guest-room", "Guest Room", "", 0),
    playlist("last-train", "Last Train", "", 0),
  ];
  const items: Record<string, LibraryItem[]> = {
    [SAVED_TRACKS_ID]: liked,
    "late-night": lateNight,
    "post-punk": postPunk,
    darkwave,
    coldwave,
    "synth-night": synthNight,
    "after-hours": afterHours,
    unsorted,
    "friend-mix": friend,
    covers,
    gothic,
    "new-wave": newWave,
    "road-songs": [],
    sunday: [],
    focus: [],
    commute: [],
    rain: [],
    weekend: [],
    headphones: [],
    "old-tapes": [],
    "night-bus": [],
    "empty-synth": [],
    kitchen: [],
    vinyl: [],
    "guest-room": [],
    "last-train": [],
  };
  return { version: CATALOG_VERSION, nextPlaylist: 1, playlists, items };
}

export function catalogNeedsReset(storage: Storage): boolean {
  const raw = storage.getItem(CATALOG_KEY);
  if (!raw) return true;
  try {
    const parsed = JSON.parse(raw) as MockCatalog;
    return parsed?.version !== CATALOG_VERSION;
  } catch {
    return true;
  }
}

export function readCatalog(storage: Storage): MockCatalog {
  if (catalogNeedsReset(storage)) {
    const fresh = freshCatalog();
    writeCatalog(storage, fresh);
    return fresh;
  }
  return JSON.parse(storage.getItem(CATALOG_KEY)!) as MockCatalog;
}

export function writeCatalog(storage: Storage, catalog: MockCatalog) {
  storage.setItem(CATALOG_KEY, JSON.stringify(catalog));
}

export function findTrack(catalog: MockCatalog, trackId: string): LibraryItem | null {
  for (const items of Object.values(catalog.items)) {
    const found = items.find((item) => item.id === trackId);
    if (found) return { ...found, artists: found.artists.map((artist) => ({ ...artist })) };
  }
  return null;
}
