/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Key of the app's own Discogs application. Set in `.env.local`. */
  readonly VITE_DISCOGS_KEY?: string;
  /** Secret of the app's own Discogs application. Set in `.env.local`. */
  readonly VITE_DISCOGS_SECRET?: string;
}
