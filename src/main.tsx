import { createRoot } from "react-dom/client";
import { abortError } from "./app/abort";
import { appHomePath, appRedirectUri, localSignInReturn } from "./app/basePath";
import { createController } from "./app/controller";
import { combineGenreSources, firstGenreAnswer } from "./genres/combine";
import { createDiscogsSource } from "./genres/discogs/source";
import { createMusicBrainzSource } from "./genres/musicbrainz/source";
import { createWikidataSource } from "./genres/wikidata/source";
import { catalogNeedsReset } from "./library/mock/catalog";
import { createMockGenres } from "./library/mock/genres";
import { createMockLibrary } from "./library/mock/library";
import { createSpotifyLibrary, spotifySignInPending } from "./library/spotify/library";
import { openMemory } from "./memory/db";
import { COMPARE_KEY, DRAFT_KEY, MOVE_KEY, PLAYLIST_CACHE_KEY } from "./preferences/keys";
import { text } from "./text";
import { App } from "./ui/App";
import "./ui/styles.css";

if (location.hostname === "localhost" || location.hostname === "::1") {
  const url = new URL(location.href);
  url.hostname = "127.0.0.1";
  location.replace(url.href);
}

const localReturn = localSignInReturn(location.href, spotifySignInPending(localStorage, sessionStorage));
if (localReturn) location.replace(localReturn);

const root = createRoot(document.getElementById("root")!);

try {
  if (localReturn) {
    // The published callback is handing this sign-in back to the local app.
  } else {
    const memory = await openMemory();
    const mocked = import.meta.env.MODE === "mock";
    if (mocked && catalogNeedsReset(localStorage)) {
      await memory.replaceAll({ version: 1, artistTags: [], groupTags: [], trackTags: [], artistSources: [] });
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(COMPARE_KEY);
      localStorage.removeItem(MOVE_KEY);
      localStorage.removeItem(PLAYLIST_CACHE_KEY);
    }
    const stoppedKey = "genre-box.stopped";
    const accountKey = "genre-box.account";
    let abortController = new AbortController();
    let paused = sessionStorage.getItem(stoppedKey) === "1";
    const activity = {
      report: (_message: string) => {},
      get signal() {
        return abortController.signal;
      },
      get stopped() {
        return paused;
      },
      remember(account: { providerId: string; providerLabel: string; userLabel: string }) {
        localStorage.setItem(accountKey, JSON.stringify(account));
      },
      forget() {
        localStorage.removeItem(accountKey);
        sessionStorage.removeItem(stoppedKey);
      },
      savedAccount() {
        const raw = localStorage.getItem(accountKey);
        if (!raw) return null;
        try {
          return JSON.parse(raw) as { providerId: string; providerLabel: string; userLabel: string };
        } catch {
          return null;
        }
      },
      start() {
        paused = false;
        sessionStorage.removeItem(stoppedKey);
        abortController.abort();
        abortController = new AbortController();
      },
      stop() {
        paused = true;
        sessionStorage.setItem(stoppedKey, "1");
        abortController.abort();
      },
    };
    const sleep = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        const signal = activity.signal;
        if (paused || signal.aborted) {
          reject(abortError());
          return;
        }
        const timer = setTimeout(() => {
          signal.removeEventListener("abort", onAbort);
          if (paused || signal.aborted) reject(abortError());
          else resolve();
        }, ms);
        const onAbort = () => {
          clearTimeout(timer);
          reject(abortError());
        };
        signal.addEventListener("abort", onAbort, { once: true });
      });
    const guardedFetch: typeof fetch = (input, init) => {
      if (paused) return Promise.reject(abortError());
      return fetch(input, { ...init, signal: activity.signal });
    };
    const library = mocked
      ? createMockLibrary({
        storage: localStorage,
        sleep,
        reload: () => location.reload(),
        onRateLimit: (seconds) => activity.report(text.progress.libraryAskedToWait(seconds)),
      })
      : createSpotifyLibrary({
        fetch: guardedFetch,
        storage: localStorage,
        session: sessionStorage,
        redirectUri: appRedirectUri(location.origin, import.meta.env.BASE_URL),
        sleep,
        randomBytes: () => crypto.getRandomValues(new Uint8Array(64)),
        navigate: (url) => {
          location.assign(url);
        },
        readLocation: () => ({ search: location.search }),
        finishRedirect: () => history.replaceState(null, "", appHomePath(import.meta.env.BASE_URL)),
        onRateLimit: (seconds) => activity.report(text.progress.libraryAskedToWait(seconds)),
      });
    const musicBrainz = createMusicBrainzSource({
      fetch: guardedFetch,
      sleep,
    });
    const wikidata = createWikidataSource({ fetch: guardedFetch, sleep });
    const discogs = createDiscogsSource({
      fetch: guardedFetch,
      sleep,
      storage: localStorage,
      defaultCredentials: { key: import.meta.env.VITE_DISCOGS_KEY ?? "", secret: import.meta.env.VITE_DISCOGS_SECRET ?? "" },
    });
    const mockGenres = createMockGenres({ sleep });
    const genres = mocked ? mockGenres : firstGenreAnswer([discogs, combineGenreSources([wikidata, musicBrainz])]);
    const controller = createController({
      library,
      genres,
      genreSetups: mocked ? [mockGenres] : [discogs],
      memory,
      tutorialStorage: localStorage,
      activity,
    });
    root.render(<App controller={controller} storageAvailable />);
  }
} catch {
  root.render(<App controller={null} storageAvailable={false} />);
}
