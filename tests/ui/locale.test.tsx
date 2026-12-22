import { fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";
import { APP_VERSION } from "../../src/app/version";
import { applyLocale, text } from "../../src/text";
import { en } from "../../src/text/en";
import { ru } from "../../src/text/ru";

const controller = {
  setup: {
    label: "Example Library",
    fields: [{ id: "id", label: "Example id" }],
    details: [],
    getValue: () => "client",
    setValue: () => {},
    isConfigured: () => true,
  },
  genreSetups: [] as AppController["genreSetups"],
  tagPlace: "notes",
  brand: testBrand,
  quotaBlockedAt: () => null as number | null,
  quotaRetryAt: () => null,
  async checkQuota() {},
  async getAccount() {
    return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
  },
  async connect() {},
  async disconnect() {},
  async listPlaylists() {
    return [{ id: "p", name: "Test Sorter", description: "", trackCount: 1, canAddTracks: true }];
  },
  async exportMemory() {
    return { version: 1 as const, artistTags: [], groupTags: [], trackTags: [], artistSources: [] };
  },
  async reloadGenres() {
    return { artists: 0, lookupFailed: 0 };
  },
  async importMemory() {},
  async saveArtistGenres() {},
  async addArtist() {
    return true;
  },
  async removeArtist() {},
  async loadDraft() {
    return null;
  },
  async discardDraft() {},
  async scan() {
    throw new Error("unused");
  },
  async saveRow() {
    throw new Error("unused");
  },
  async renameCreate() {
    throw new Error("unused");
  },
  async askAgain() {
    throw new Error("unused");
  },
  async removeCreate() {
    throw new Error("unused");
  },
  async confirm() {
    throw new Error("unused");
  },
  async retry() {
    throw new Error("unused");
  },
  async loadCompare() {
    return null;
  },
  async discardCompare() {},
  async compare() {
    throw new Error("unused");
  },
  chooseArtist() {
    throw new Error("unused");
  },
  createComparePlaylist() {
    throw new Error("unused");
  },
  updateComparePlaylist() {
    throw new Error("unused");
  },
  removeComparePlaylist() {
    throw new Error("unused");
  },
  async confirmCompare() {
    throw new Error("unused");
  },
  async retryCompare() {
    throw new Error("unused");
  },
  lastCompareResult: () => null,
  async loadMove() {
    return null;
  },
  async discardMove() {},
  async move() {
    throw new Error("unused");
  },
  chooseMoveArtist() {
    throw new Error("unused");
  },
  createMovePlaylist() {
    throw new Error("unused");
  },
  updateMovePlaylist() {
    throw new Error("unused");
  },
  removeMovePlaylist() {
    throw new Error("unused");
  },
  async confirmMove() {
    throw new Error("unused");
  },
  async retryMove() {
    throw new Error("unused");
  },
  lastMoveResult: () => null,
  stop() {},
  resume() {},
  isStopped: () => false,
  rememberAccount() {},
  savedAccount: () => null,
  lastResult: () => null,
  lightLoads: () => false,
  setLightLoads() {},
  needsQuotaCheck: () => true,
  async clearSavedData() {},
} satisfies AppController;

afterEach(() => {
  localStorage.removeItem("genre-box.locale");
  Object.defineProperty(navigator, "language", { configurable: true, value: "en-US" });
});

describe("locale", () => {
  it("keeps Account, API, and Memory in separate settings cards", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const account = view.getByRole("heading", { name: "Account" }).closest(".MuiCard-root");
    const api = view.getByRole("heading", { name: "API" }).closest(".MuiCard-root");
    const memory = view.getByRole("heading", { name: "Memory" }).closest(".MuiCard-root");
    expect(account).toBeTruthy();
    expect(api).toBeTruthy();
    expect(memory).toBeTruthy();
    expect(account).not.toBe(api);
    expect(api).not.toBe(memory);
  });

  it("places the Language card below Account", async () => {
    const { container } = render(<App controller={controller} storageAvailable />);
    const view = within(container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const headings = [...container.querySelectorAll(".settings-stack h3")].map((heading) => heading.textContent);
    expect(headings).toEqual(["Account", "Language", "Theme", "API", "Loading", "Memory", "About"]);
  });

  it("shows the app version in the About card at the bottom of settings", async () => {
    const { container } = render(<App controller={controller} storageAvailable />);
    const view = within(container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const about = view.getByRole("heading", { name: "About" });
    const card = about.closest(".MuiCard-root");
    expect(card).toBeTruthy();
    expect(within(card as HTMLElement).getByText(`Version: ${APP_VERSION}`)).toBeTruthy();
    const cards = [...container.querySelectorAll(".settings-stack > .MuiCard-root")];
    expect(cards.at(-1)).toBe(card);
    expect(view.getByRole("heading", { name: "Memory" }).closest(".MuiCard-root")).not.toBe(card);
  });

  it("lets the user pick a locale from a settings dropdown with soft flags and no ring", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    expect(view.queryByRole("listbox", { name: "Language" })).toBeNull();
    const select = view.getByRole("combobox", { name: "Language" });
    expect(select.textContent).toContain("English");
    expect(select.querySelector(".locale-mark")).toBeTruthy();
    const closedFlag = select.querySelector("svg[data-flag='gb']");
    expect(closedFlag?.querySelector("[data-part='frame']")).toBeNull();
    expect(closedFlag?.querySelector("[data-part='soft']")?.getAttribute("opacity")).toBe("0.78");
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.locale-mark svg\s*\{[^}]*filter:\s*grayscale\(1\)/s);
    expect(css).toMatch(/\.locale-mark::after\s*\{[^}]*mix-blend-mode:\s*color/s);
    expect(css).toMatch(/\.locale-mark::after\s*\{[^}]*#64FFDA/s);
    expect(css).toMatch(/\.locale-mark::after\s*\{[^}]*#03DAC6/s);
    expect(css).toMatch(/\.locale-mark::after\s*\{[^}]*#018786/s);
    fireEvent.mouseDown(select);
    const menu = within(document.body).getByRole("listbox");
    const english = within(menu).getByRole("option", { name: "English" });
    const russian = within(menu).getByRole("option", { name: "Русский" });
    expect(english.querySelector(".locale-mark")).toBeTruthy();
    expect(russian.querySelector(".locale-mark")).toBeTruthy();
    const englishFlag = english.querySelector("svg[data-flag='gb']");
    const russianFlag = russian.querySelector("svg[data-flag='ru']");
    expect(englishFlag?.querySelector("[data-part='saltire']")).toBeTruthy();
    expect(englishFlag?.querySelector("[data-part='cross']")).toBeTruthy();
    const saltireClip = englishFlag?.querySelector("clipPath path")?.getAttribute("d") ?? "";
    expect(saltireClip).toMatch(/h-16/);
    expect(englishFlag?.querySelector("[data-part='saltire-red']")?.getAttribute("stroke")).toBe("#c8102e");
    expect(russianFlag?.querySelectorAll("[data-part='band']")).toHaveLength(3);
    expect(englishFlag?.querySelector("[data-part='clip']")?.tagName.toLowerCase()).toBe("circle");
    expect(russianFlag?.querySelector("[data-part='clip']")?.tagName.toLowerCase()).toBe("circle");
    expect(englishFlag?.querySelector("[data-part='frame']")).toBeNull();
    expect(russianFlag?.querySelector("[data-part='frame']")).toBeNull();
    expect(englishFlag?.querySelector("[data-part='soft']")?.getAttribute("opacity")).toBe("0.78");
    expect(russianFlag?.querySelector("[data-part='soft']")?.getAttribute("opacity")).toBe("0.78");
    expect(menu.textContent).not.toMatch(/🇬🇧|🇷🇺/);
    fireEvent.click(russian);
    expect(localStorage.getItem("genre-box.locale")).toBe("ru");
    expect((view.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement).disabled).toBe(true);
    expect(view.getByRole("heading", { name: "Настройки" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Главная" })).toBeTruthy();
    expect(view.getByRole("combobox", { name: "Language" }).textContent).toContain("Русский");
    expect(view.getByText("Тема меняет вид всего приложения: панели, элементы управления и иконки.")).toBeTruthy();
  });

  it("spaces the language dropdown below the heading and paints it like a dialog", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.locale-select\.MuiFormControl-root\s*\{[^}]*margin-top:\s*8px/s);
    expect(css).toMatch(/\.locale-select \.MuiOutlinedInput-root\s*\{[^}]*background:\s*#1E1E1E/s);
    expect(css).toMatch(/\.locale-select \.MuiOutlinedInput-root\s*\{[^}]*background-image:\s*none/s);
    expect(css).toMatch(/\.locale-select \.MuiOutlinedInput-notchedOutline\s*\{[^}]*border-color:\s*var\(--mui-palette-divider/s);
    expect(css).toMatch(/\.locale-menu\.MuiPaper-root\s*\{[^}]*background:\s*#1E1E1E/s);
    expect(css).toMatch(/\.locale-menu\.MuiPaper-root\s*\{[^}]*background-image:\s*none/s);
    expect(css).toMatch(/\.locale-menu\.MuiPaper-root\s*\{[^}]*border:\s*1px solid var\(--mui-palette-divider/s);
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Language" }));
    expect(document.body.querySelector(".locale-menu.MuiPaper-root")).toBeTruthy();
  });

  it("uses a rounded dropdown icon and an outlined selected language row", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.locale-menu \.MuiList-root\s*\{[^}]*padding:\s*8px/s);
    expect(css).toMatch(/\.locale-menu \.MuiMenuItem-root\s*\{[^}]*border-radius:\s*12px/s);
    expect(css).toMatch(/\.locale-menu \.MuiMenuItem-root\.Mui-selected\s*\{[^}]*background:\s*transparent/s);
    expect(css).toMatch(/:root\s*\{[^}]*--selection-border-width:\s*1px/s);
    expect(css).toMatch(/\.locale-menu \.MuiMenuItem-root\.Mui-selected\s*\{[^}]*outline:\s*var\(--selection-border-width\) solid var\(--mui-palette-primary-main/s);
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const select = view.getByRole("combobox", { name: "Language" });
    expect(select.parentElement?.querySelector("[data-symbol='expand_more']")).toBeTruthy();
    expect(select.parentElement?.querySelector("[data-testid='ArrowDropDownIcon']")).toBeNull();
    fireEvent.mouseDown(select);
    const english = within(document.body).getByRole("option", { name: "English" });
    expect(english.className).toMatch(/Mui-selected/);
  });

  it("restores a saved locale on the next visit", async () => {
    localStorage.setItem("genre-box.locale", "ru");
    const view = within(render(<App controller={controller} storageAvailable />).container);
    expect(await view.findByRole("heading", { name: "Исходный плейлист" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Настройки" })).toBeTruthy();
  });

  it("uses the system locale when nothing is saved yet", async () => {
    Object.defineProperty(navigator, "language", { configurable: true, value: "ru-RU" });
    const view = within(render(<App controller={controller} storageAvailable />).container);
    expect(await view.findByRole("heading", { name: "Исходный плейлист" })).toBeTruthy();
  });

  it("sets the document title from the locale catalog", () => {
    applyLocale("en");
    expect(document.title).toBe(en.appName);
    applyLocale("ru");
    expect(document.title).toBe(ru.appName);
  });

  it("shows the saved-tracks playlist and mock account in the active locale", async () => {
    const localized = {
      ...controller,
      brand: {
        ...testBrand,
        get name() {
          return text.mock.label;
        },
      },
      async getAccount() {
        return { providerId: "mock", providerLabel: text.mock.label, userLabel: text.mock.user };
      },
      async listPlaylists() {
        return [{ id: "saved-tracks", name: text.library.savedTracks, description: "", trackCount: 3, canAddTracks: false }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={localized} storageAvailable />).container);
    expect(await view.findByRole("option", { name: /Liked Songs/ })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Settings" }));
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Language" }));
    fireEvent.click(within(document.body).getByRole("option", { name: "Русский" }));
    expect(view.getAllByText("Тестовая библиотека: Тестовый слушатель").length).toBeGreaterThan(0);
    fireEvent.click(view.getByRole("button", { name: "Главная", hidden: true }));
    expect(await view.findByRole("option", { name: /Любимые треки/ })).toBeTruthy();
    expect(view.queryByRole("option", { name: /Liked Songs/ })).toBeNull();
  });

  it("names languages from the active locale catalog", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Language" }));
    const menu = within(document.body).getByRole("listbox");
    expect(within(menu).getByRole("option", { name: en.locales.en })).toBeTruthy();
    expect(within(menu).getByRole("option", { name: en.locales.ru })).toBeTruthy();
  });
});
