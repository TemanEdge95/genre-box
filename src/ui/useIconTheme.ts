import { useEffect, useState } from "react";
import type { ThemeName } from "../preferences/theme";

export const THEME_EVENT = "genre-box-theme";

function currentTheme(): ThemeName {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "glass" ? "glass" : "plain";
}

export function useIconTheme(): ThemeName {
  const [theme, setTheme] = useState<ThemeName>(currentTheme);
  useEffect(() => {
    const sync = () => setTheme(currentTheme());
    window.addEventListener(THEME_EVENT, sync);
    sync();
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);
  return theme;
}
