import { createRoot } from "react-dom/client";
import { createController } from "./app/controller";
import { createLastFmSource } from "./genres/lastfm/source";
import { createSpotifyLibrary } from "./library/spotify/library";
import { openMemory } from "./memory/db";
import { App } from "./ui/App";
import "./ui/styles.css";

const root = createRoot(document.getElementById("root")!);

try {
  const memory = await openMemory();
  const library = createSpotifyLibrary({
    fetch,
    storage: localStorage,
    session: sessionStorage,
    redirectUri: `${location.origin}/callback`,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    randomBytes: () => crypto.getRandomValues(new Uint8Array(64)),
    navigate: (url) => {
      location.assign(url);
    },
    readLocation: () => ({ search: location.search }),
  });
  const genres = createLastFmSource({ fetch, storage: localStorage });
  const controller = createController({ library, genres, memory, tutorialStorage: localStorage });
  root.render(<App controller={controller} storageAvailable />);
} catch {
  root.render(<App controller={null} storageAvailable={false} />);
}
