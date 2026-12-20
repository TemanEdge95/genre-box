import { GenreLookupError, type GenreSetup, type GenreSource, type GenreSuggestion } from "../../genres/types";
import { text } from "../../text";

const WAIT_MS = 600;

const ANSWERS: Record<string, GenreSuggestion[]> = {
  "Joy Division": [{ tag: "#post_punk", weight: 10 }],
  "The Cure": [{ tag: "#post_punk", weight: 6 }, { tag: "#darkwave", weight: 4 }, { tag: "#new_wave", weight: 3 }],
  Bauhaus: [{ tag: "#gothic_rock", weight: 8 }, { tag: "#post_punk", weight: 5 }],
  "Sisters of Mercy": [{ tag: "#gothic_rock", weight: 7 }, { tag: "#darkwave", weight: 6 }],
  "Depeche Mode": [{ tag: "#synth", weight: 8 }, { tag: "#new_wave", weight: 6 }],
  "New Order": [{ tag: "#new_wave", weight: 7 }, { tag: "#synth", weight: 5 }],
  "Clan of Xymox": [{ tag: "#darkwave", weight: 8 }],
  "Lebanon Hanover": [{ tag: "#cold_wave", weight: 8 }, { tag: "#darkwave", weight: 4 }],
  "Boy Harsher": [{ tag: "#darkwave", weight: 7 }, { tag: "#synth", weight: 4 }],
  "Molchat Doma": [{ tag: "#post_punk", weight: 7 }, { tag: "#cold_wave", weight: 6 }],
  "She Past Away": [{ tag: "#darkwave", weight: 8 }, { tag: "#post_punk", weight: 3 }],
  "TR/ST": [{ tag: "#darkwave", weight: 6 }, { tag: "#synth", weight: 5 }],
  "Anna Vale": [{ tag: "#synth", weight: 4 }],
  "Paper Route": [],
};

export function createMockGenres(deps: { sleep: (ms: number) => Promise<void> }): GenreSource & GenreSetup {
  return {
    id: "mock-genres",
    get label() {
      return text.genres.mock.label;
    },
    fields: [],
    details: [],
    get caption() {
      return text.genres.mock.caption;
    },
    getValue: () => "",
    setValue: () => {},
    isConfigured: () => true,
    async getArtistTags(artistName) {
      await deps.sleep(WAIT_MS);
      if (artistName === "Lost Signal") throw new GenreLookupError();
      return (ANSWERS[artistName] ?? []).map((entry) => ({ ...entry }));
    },
  };
}
