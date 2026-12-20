import { fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";
import { APP_VERSION } from "../../src/app/version";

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
  async confirmCompare() {
    throw new Error("unused");
  },
  async retryCompare() {
    throw new Error("unused");
  },
  lastCompareResult: () => null,
  stop() {},
  resume() {},
  isStopped: () => false,
  rememberAccount() {},
  savedAccount: () => null,
  lastResult: () => null,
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
    expect(headings).toEqual(["Account", "Language", "API", "Memory", "About app"]);
  });

  it("shows the app version in the About app card at the bottom of settings", async () => {
    const { container } = render(<App controller={controller} storageAvailable />);
    const view = within(container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const about = view.getByRole("heading", { name: "About app" });
    const card = about.closest(".MuiCard-root");
    expect(card).toBeTruthy();
    expect(within(card as HTMLElement).getByText(`Version: ${APP_VERSION}`)).toBeTruthy();
    const cards = [...container.querySelectorAll(".settings-stack > .MuiCard-root")];
    expect(cards.at(-1)).toBe(card);
    expect(view.getByRole("heading", { name: "Memory" }).closest(".MuiCard-root")).not.toBe(card);
  });

  it("lets the user pick a locale from a settings list with a trailing check", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const list = view.getByRole("listbox", { name: "Language" });
    const english = within(list).getByRole("option", { name: "English" });
    const russian = within(list).getByRole("option", { name: "Русский" });
    expect(english.getAttribute("aria-selected")).toBe("true");
    expect(english.querySelector(".list-check")).toBeTruthy();
    const englishMark = english.querySelector(".locale-mark");
    const russianMark = russian.querySelector(".locale-mark");
    expect(englishMark).toBeTruthy();
    expect(russianMark).toBeTruthy();
    expect(englishMark?.textContent).toBe("");
    expect(russianMark?.textContent).toBe("");
    const englishFlag = englishMark?.querySelector("svg[data-flag='gb']");
    const russianFlag = russianMark?.querySelector("svg[data-flag='ru']");
    expect(englishFlag).toBeTruthy();
    expect(russianFlag).toBeTruthy();
    expect(englishFlag?.querySelector("[data-part='saltire']")).toBeTruthy();
    expect(englishFlag?.querySelector("[data-part='cross']")).toBeTruthy();
    expect(russianFlag?.querySelectorAll("[data-part='band']")).toHaveLength(3);
    expect(englishFlag?.querySelector("[data-part='frame']")).toBeTruthy();
    expect(russianFlag?.querySelector("[data-part='frame']")).toBeTruthy();
    expect(englishFlag?.querySelector("[data-part='clip']")?.tagName.toLowerCase()).toBe("circle");
    expect(russianFlag?.querySelector("[data-part='clip']")?.tagName.toLowerCase()).toBe("circle");
    expect(englishFlag?.querySelector("[data-part='frame']")?.tagName.toLowerCase()).toBe("circle");
    expect(russianFlag?.querySelector("[data-part='frame']")?.tagName.toLowerCase()).toBe("circle");
    expect(list.textContent).not.toMatch(/🇬🇧|🇷🇺/);
    fireEvent.click(russian);
    expect(localStorage.getItem("genre-box.locale")).toBe("ru");
    expect(view.getByRole("heading", { name: "Настройки" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Главная" })).toBeTruthy();
    expect(within(view.getByRole("listbox", { name: "Язык" })).getByRole("option", { name: "Русский" }).getAttribute("aria-selected")).toBe("true");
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
});
