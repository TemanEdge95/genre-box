/** Vite base path, always ending with a slash. */
export function appBasePath(base = "/"): string {
  return base.endsWith("/") ? base : `${base}/`;
}

/** Home address of the installed app, including a GitHub Pages project folder. */
export function appHomePath(base = "/"): string {
  return appBasePath(base);
}

/** The published app address the library returns to after sign-in. */
export const PAGES_CALLBACK = "https://temanedge95.github.io/genre-box/callback";

const LOCAL_CALLBACK = "http://127.0.0.1:5173/callback";

function isLocalOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return host === "127.0.0.1" || host === "localhost" || host === "::1";
  } catch {
    return false;
  }
}

/** The library returns to this address after sign-in. Local real builds use the published callback. */
export function appRedirectUri(origin: string, base = "/"): string {
  if (isLocalOrigin(origin)) return PAGES_CALLBACK;
  return `${origin}${appBasePath(base)}callback`;
}

/**
 * GitHub Pages receives the sign-in, then sends an unfinished local login back to the local app.
 * A Pages visit that already started sign-in keeps the return on Pages.
 */
export function localSignInReturn(href: string, signInPending: boolean): string | null {
  if (signInPending) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.origin !== "https://temanedge95.github.io") return null;
  if (url.pathname !== "/genre-box/callback") return null;
  if (!url.searchParams.get("code")) return null;
  return `${LOCAL_CALLBACK}${url.search}`;
}

/** A public file that stays inside the GitHub Pages project folder. */
export function appAssetPath(path: string, base = "/"): string {
  return `${appBasePath(base)}${path.replace(/^\//, "")}`;
}
