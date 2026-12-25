import { SCHEME_KEY } from "./keys";

export type SchemeName = "light" | "dark";

export const SCHEME_EVENT = "genre-box-scheme";

export type SchemeMedia = {
  matches: boolean;
};

function isScheme(value: string | null): value is SchemeName {
  return value === "light" || value === "dark";
}

function currentMedia(): SchemeMedia {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return { matches: false };
  }
  return window.matchMedia("(prefers-color-scheme: light)");
}

function deviceDefault(media: SchemeMedia): SchemeName {
  return media.matches ? "light" : "dark";
}

export function hasSavedScheme(storage: Storage = localStorage): boolean {
  try {
    return isScheme(storage.getItem(SCHEME_KEY));
  } catch {
    return false;
  }
}

export function readScheme(storage: Storage = localStorage, media: SchemeMedia = currentMedia()): SchemeName {
  try {
    const saved = storage.getItem(SCHEME_KEY);
    if (isScheme(saved)) return saved;
  } catch {
    // The device setting still applies for this visit.
  }
  return deviceDefault(media);
}

export function saveScheme(scheme: SchemeName, storage: Storage = localStorage) {
  try {
    storage.setItem(SCHEME_KEY, scheme);
  } catch {
    // The choice still applies for this visit.
  }
}

function chromeColor(scheme: SchemeName): string {
  const glass = typeof document !== "undefined" && document.documentElement.dataset.theme === "glass";
  if (scheme === "light") return glass ? "#eef3f3" : "#f5f5f5";
  return glass ? "#16181a" : "#121212";
}

export function applyScheme(scheme: SchemeName) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.scheme = scheme;
  document.documentElement.style.colorScheme = scheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", chromeColor(scheme));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SCHEME_EVENT));
}
