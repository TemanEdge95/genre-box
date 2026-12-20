import type { LibrarySetup } from "../library/types";
import type { Tag } from "../tags/normalize";
import { text } from "../text";

/** What a genre source needs from the user, such as a key. It has the same shape as a library's setup. */
export interface GenreCredit {
  text: string;
  url: string;
}

export type GenreSetup = LibrarySetup & {
  /** The credit the source asks to be shown wherever its data is used. */
  credit?: GenreCredit;
  /** What Settings says under the source's title, in place of the usual line about an optional source. */
  caption?: string;
};

export interface GenreSuggestion {
  tag: Tag;
  weight: number;
}

/** The genre source could not answer. This is different from an artist that has no genres. */
export class GenreLookupError extends Error {
  constructor(message = text.genres.unreachable) {
    super(message);
    this.name = "GenreLookupError";
  }
}

export interface GenreSource {
  readonly id: string;
  readonly label: string;
  isConfigured(): boolean;
  getArtistTags(artistName: string): Promise<GenreSuggestion[]>;
}
