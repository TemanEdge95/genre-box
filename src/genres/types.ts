import type { Tag } from "../tags/normalize";

export interface GenreSuggestion {
  tag: Tag;
  weight: number;
}

export interface GenreSource {
  readonly id: string;
  readonly label: string;
  isConfigured(): boolean;
  getArtistTags(artistName: string): Promise<GenreSuggestion[]>;
}

export interface GenreSetup {
  label: string;
  getApiKey(): string | null;
  setApiKey(value: string): void;
}
