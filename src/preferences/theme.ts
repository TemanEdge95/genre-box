import { THEME_KEY } from "./keys";

export type ThemeName = "plain" | "glass";

export type ThemeNavigator = {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
};

function isTheme(value: string | null): value is ThemeName {
  return value === "plain" || value === "glass";
}

function currentNavigator(): ThemeNavigator {
  if (typeof navigator === "undefined") {
    return { userAgent: "", platform: "", maxTouchPoints: 0 };
  }
  return {
    userAgent: navigator.userAgent ?? "",
    platform: navigator.platform ?? "",
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  };
}

export function isAppleDevice(device: ThemeNavigator = currentNavigator()): boolean {
  const userAgent = device.userAgent;
  const platform = device.platform;
  if (/iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(userAgent)) return true;
  if (/^(MacIntel|MacPPC|iPhone|iPad|iPod)$/i.test(platform)) return true;
  if (platform === "MacIntel" && device.maxTouchPoints > 1) return true;
  return false;
}

function deviceDefault(device: ThemeNavigator): ThemeName {
  return isAppleDevice(device) ? "glass" : "plain";
}

export function readTheme(storage: Storage = localStorage, device: ThemeNavigator = currentNavigator()): ThemeName {
  try {
    const saved = storage.getItem(THEME_KEY);
    if (isTheme(saved)) return saved;
  } catch {
    // The device default still applies for this visit.
  }
  return deviceDefault(device);
}

export function saveTheme(theme: ThemeName, storage: Storage = localStorage) {
  try {
    storage.setItem(THEME_KEY, theme);
  } catch {
    // The choice still applies for this visit.
  }
}

export function applyTheme(theme: ThemeName) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("genre-box-theme"));
  const scheme = document.documentElement.dataset.scheme;
  if (scheme === "light" || scheme === "dark") {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const glass = theme === "glass";
      meta.setAttribute("content", scheme === "light" ? (glass ? "#eef3f3" : "#f5f5f5") : glass ? "#16181a" : "#121212");
    }
  }
}
