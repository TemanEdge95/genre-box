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
}

export interface CreatePlaylistInput {
  name: string;
  description: string;
  isPublic: boolean;
}

export interface LibraryProvider {
  readonly id: string;
  readonly label: string;
  getAccount(): Promise<LibraryAccount | null>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  listPlaylists(): Promise<PlaylistSummary[]>;
  getItems(playlistId: string): Promise<LibraryItem[]>;
  createPlaylist(input: CreatePlaylistInput): Promise<PlaylistSummary>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
}

export interface LibrarySetup {
  label: string;
  redirectUri: string;
  getClientId(): string | null;
  setClientId(value: string): void;
}
