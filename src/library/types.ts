import type { Tag } from "../tags/normalize";
import { text } from "../text";

export interface LibraryAccount {
  providerId: string;
  providerLabel: string;
  userLabel: string;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  description: string;
  trackCount: number | null;
  canAddTracks: boolean;
  /** True when the signed-in user made this playlist, or when it is Liked Songs. */
  owned?: boolean;
  /** A picture of the playlist, when the library has one. */
  imageUrl?: string;
  /**
   * A value that changes whenever the playlist's contents change, when the library can tell.
   * An unchanged value lets the app skip reading the playlist again.
   */
  revision?: string;
}

export interface ArtistRef {
  id: string;
  name: string;
}

export type LibraryItemKind = "track" | "episode" | "local";

export interface LibraryItem {
  id: string;
  name: string;
  artists: ArtistRef[];
  kind: LibraryItemKind;
  /** The title of the release the track is on. A single and the album that holds it are different releases. */
  album?: string;
  /** The release this track is on, when the library can open that page. */
  albumId?: string;
  durationMs?: number;
}

export interface CreatePlaylistInput {
  name: string;
  description: string;
  isPublic: boolean;
}

/**
 * How a library records and reads genre tags on its playlists.
 * A library decides which playlist fields carry tags, so the rest of the app
 * never looks at descriptions or titles itself.
 */
export interface PlaylistTagging {
  /** Where tags are kept, as a noun for help text, such as "description". */
  readonly tagPlace: string;
  /** The tags found on an existing playlist. */
  tagsOf(playlist: PlaylistSummary): Tag[];
  /** What to send to the library to create a playlist that carries these tags. */
  newPlaylist(input: { name: string; tags: Tag[] }): CreatePlaylistInput;
}

/**
 * How a library asks to be credited. Anything shown from the library, such as names of tracks,
 * artists, and playlists, is shown with its mark and a link back to it.
 */
export type LibraryLinkKind = "track" | "playlist" | "artist" | "album" | "episode";

/** How the app should open one library page. The library decides the address and whether a new window is needed. */
export interface LibraryLink {
  href: string;
  target?: string;
  rel?: string;
}

export interface LibraryBrand {
  name: string;
  /** The `d` of one path in a 24 by 24 drawing of the library's icon. It is drawn as given. */
  iconPath: string;
  /** The page of the library's own app or site for one thing the app shows. */
  urlFor(kind: LibraryLinkKind, id: string): string;
  /** The address and the way to open it. Opening rules stay with the library. */
  linkFor(kind: LibraryLinkKind, id: string): LibraryLink;
}

export interface LibraryProvider {
  readonly id: string;
  readonly label: string;
  readonly tagging: PlaylistTagging;
  readonly brand: LibraryBrand;
  getAccount(): Promise<LibraryAccount | null>;
  /** One request in the same quota as reading playlists. Throws `LibraryQuotaError` when that quota is used up. */
  checkQuota(): Promise<void>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getItems(playlistId: string): Promise<LibraryItem[]>;
  createPlaylist(input: CreatePlaylistInput): Promise<PlaylistSummary>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
  /** Removes every copy of these tracks from the playlist. */
  removeTracks(playlistId: string, trackIds: string[]): Promise<void>;
}

export class LibraryQuotaError extends Error {
  /** When the library said the quota returns, as a unix time in milliseconds. Null when it did not say. */
  readonly retryAt: number | null;

  constructor(retryAt: number | null = null) {
    super(text.library.quotaExceeded);
    this.name = "LibraryQuotaError";
    this.retryAt = retryAt;
  }
}

/** One value the user can enter for a library, such as an application id. */
export interface SetupField {
  id: string;
  label: string;
  /** A short line under the field explaining what to type. */
  hint?: string;
}

/** A read-only fact the user may need while setting a library up. */
export interface SetupDetail {
  label: string;
  value: string;
}

/** A page the user opens while creating the application that signs them in. */
export interface SetupPage {
  href: string;
}

/**
 * What a library needs from the user before it can connect.
 * The settings screen draws whatever fields and details the library lists.
 */
export interface LibrarySetup {
  label: string;
  fields: SetupField[];
  details: SetupDetail[];
  setupPage?: SetupPage;
  getValue(fieldId: string): string;
  setValue(fieldId: string, value: string): void;
  isConfigured(): boolean;
}
