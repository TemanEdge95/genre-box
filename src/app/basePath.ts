/** Vite base path, always ending with a slash. */
export function appBasePath(base = "/"): string {
  return base.endsWith("/") ? base : `${base}/`;
}

/** Home address of the installed app, including a GitHub Pages project folder. */
export function appHomePath(base = "/"): string {
  return appBasePath(base);
}

/** The library returns to this address after sign-in. */
export function appRedirectUri(origin: string, base = "/"): string {
  return `${origin}${appBasePath(base)}callback`;
}

/** A public file that stays inside the GitHub Pages project folder. */
export function appAssetPath(path: string, base = "/"): string {
  return `${appBasePath(base)}${path.replace(/^\//, "")}`;
}
