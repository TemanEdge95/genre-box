import { fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppController } from "../../src/app/controller";
import { App } from "../../src/ui/App";
import { testBrand } from "../support/brand";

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

const windowsChrome = {
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  platform: "Win32",
  maxTouchPoints: 0,
};

const macChrome = {
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  platform: "MacIntel",
  maxTouchPoints: 0,
};

function stubNavigator(device: { userAgent: string; platform: string; maxTouchPoints: number }) {
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, get: () => device.userAgent });
  Object.defineProperty(window.navigator, "platform", { configurable: true, get: () => device.platform });
  Object.defineProperty(window.navigator, "maxTouchPoints", { configurable: true, get: () => device.maxTouchPoints });
}

beforeEach(() => {
  stubNavigator(windowsChrome);
});

afterEach(() => {
  stubNavigator(windowsChrome);
  localStorage.removeItem("genre-box.theme");
  document.documentElement.removeAttribute("data-theme");
});

describe("theme", () => {
  it("starts on Plain", async () => {
    stubNavigator(windowsChrome);
    localStorage.removeItem("genre-box.theme");
    render(<App controller={controller} storageAvailable />);
    expect(document.documentElement.dataset.theme).toBe("plain");
  });

  it("starts on Glass on an Apple device when nothing is saved", async () => {
    stubNavigator(macChrome);
    localStorage.removeItem("genre-box.theme");
    render(<App controller={controller} storageAvailable />);
    expect(document.documentElement.dataset.theme).toBe("glass");
    expect(localStorage.getItem("genre-box.theme")).toBeNull();
  });

  it("keeps a saved Plain choice on an Apple device", async () => {
    stubNavigator(macChrome);
    localStorage.setItem("genre-box.theme", "plain");
    render(<App controller={controller} storageAvailable />);
    expect(document.documentElement.dataset.theme).toBe("plain");
  });

  it("switches to Glass from Settings and saves the choice", async () => {
    stubNavigator(windowsChrome);
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    expect(view.getByRole("heading", { name: "Theme" })).toBeTruthy();
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Theme" }));
    fireEvent.click(within(document.body).getByRole("option", { name: "Glass" }));
    expect(document.documentElement.dataset.theme).toBe("glass");
    expect(localStorage.getItem("genre-box.theme")).toBe("glass");
  });

  it("restores Glass on the next visit", async () => {
    localStorage.setItem("genre-box.theme", "glass");
    render(<App controller={controller} storageAvailable />);
    expect(document.documentElement.dataset.theme).toBe("glass");
  });

  it("stays on Plain when the saved value is unknown", async () => {
    stubNavigator(windowsChrome);
    localStorage.setItem("genre-box.theme", "neon");
    render(<App controller={controller} storageAvailable />);
    expect(document.documentElement.dataset.theme).toBe("plain");
  });

  it("paints Glass panels with blur and a teal glow", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*backdrop-filter:\s*blur\(28px\)\s*saturate/);
    expect(css).toMatch(/\[data-theme="glass"\] body \{[^}]*background-color:\s*#16181a/);
    expect(css).toMatch(/\[data-theme="glass"\] body \{[^}]*rgba\(90,\s*120,\s*128,\s*0\.22\)/);
    expect(css).toMatch(/\[data-theme="glass"\] body \{[^}]*rgba\(3,\s*218,\s*198,\s*0\.14\)/);
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*rgba\(18,\s*18,\s*18,\s*0\.42\)/);
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*inset 0 1px 0 rgba\(255,\s*255,\s*255,\s*0\.22\)/);
    expect(css).toMatch(/prefers-reduced-transparency:\s*reduce/);
  });

  it("paints Glass on remaining controls and surfaces", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    const remaining = [
      "choice-bar",
      "MuiToggleButtonGroup-root",
      "MuiOutlinedInput-root",
      "MuiButton-outlined",
      "MuiButton-contained",
      "MuiChip-root",
      "MuiAlert-root",
      "MuiIconButton-root",
      "action-bar",
      "destinations",
      "list.is-grid .list-main",
      "compare-side",
      "stat",
      "symbol-switch",
      "app-update",
      "cover-frame",
      "MuiLinearProgress-root",
    ];
    for (const selector of remaining) {
      expect(css, selector).toMatch(new RegExp(`\\[data-theme="glass"\\][\\s\\S]*${selector.replace(".", "\\.")}`));
    }
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*MuiButton-contained[\s\S]*backdrop-filter/);
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*MuiOutlinedInput-root[\s\S]*backdrop-filter/);
    expect(css).toMatch(/prefers-reduced-transparency:\s*reduce[\s\S]*MuiButton-outlined/);
    expect(css).toMatch(/prefers-reduced-transparency:\s*reduce[\s\S]*MuiOutlinedInput-root/);
  });

  it("keeps selected Glass chips readable on a teal fill", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\][^{]*MuiChip-filled[^{]*\{[^}]*background-color:\s*rgba\(3,\s*218,\s*198,\s*0\.72\)/,
    );
    expect(css).toMatch(/\[data-theme="glass"\][^{]*MuiChip-filled[^{]*\{[^}]*color:\s*#000000/);
    expect(css).toMatch(
      /prefers-reduced-transparency:\s*reduce[\s\S]*MuiChip-filled[\s\S]*background-color:\s*#03DAC6/,
    );
  });

  it("describes what Theme covers", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    expect(view.getByText("Theme changes the look of the whole app, including panels, controls, and icons.")).toBeTruthy();
  });

  it("switches app icons to the iOS outline set when Glass is chosen", async () => {
    stubNavigator(windowsChrome);
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const home = view.getByRole("button", { name: "Main page" }).querySelector("svg");
    expect(home?.getAttribute("viewBox")).toBe("0 -960 960 960");
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Theme" }));
    fireEvent.click(within(document.body).getByRole("option", { name: "Glass" }));
    expect(view.getByRole("button", { name: "Main page" }).querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 24 24");
  });
});
