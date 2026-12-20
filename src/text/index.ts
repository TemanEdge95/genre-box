import { LOCALE_KEY } from "../preferences/keys";
import { en, type Messages } from "./en";
import { ru } from "./ru";

export type Locale = "en" | "ru";

const catalogs: Record<Locale, Messages> = { en, ru };

export const LOCALES: Locale[] = ["en", "ru"];

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ru: "Русский",
};

function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "ru";
}

export function systemLocale(language = typeof navigator === "undefined" ? "en" : navigator.language): Locale {
  return language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

export function readLocale(storage: Storage = localStorage): Locale {
  try {
    const saved = storage.getItem(LOCALE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // The system language still applies for this visit.
  }
  return systemLocale();
}

export function saveLocale(locale: Locale, storage: Storage = localStorage) {
  try {
    storage.setItem(LOCALE_KEY, locale);
  } catch {
    // The choice still applies for this visit.
  }
}

/** The language in use. Call `applyLocale` to switch. */
export let text: Messages = catalogs[readLocale()];
export let locale: Locale = readLocale();

export function applyLocale(next: Locale) {
  locale = next;
  text = catalogs[next];
  if (typeof document !== "undefined") document.documentElement.lang = next;
}

applyLocale(locale);

export type { Messages };
