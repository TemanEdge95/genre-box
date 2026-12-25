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
    localStorage.removeItem("genre-box.scheme");
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.removeAttribute("data-scheme");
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

  it("shows Light and Dark under Theme and saves the choice", async () => {
    stubNavigator(windowsChrome);
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const theme = view.getByRole("heading", { name: "Theme" }).closest(".MuiCard-root") as HTMLElement;
    const scheme = within(theme).getByRole("combobox", { name: "Appearance" });
    expect(theme.compareDocumentPosition(scheme) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.documentElement.dataset.scheme).toBe("dark");
    fireEvent.mouseDown(scheme);
    fireEvent.click(within(document.body).getByRole("option", { name: "Light" }));
    expect(document.documentElement.dataset.scheme).toBe("light");
    expect(localStorage.getItem("genre-box.scheme")).toBe("light");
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
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*backdrop-filter:\s*blur\(12px\)\s*saturate/);
    expect(css).toMatch(/\[data-theme="glass"\] body \{[^}]*background-color:\s*#16181a/);
    expect(css).toMatch(/\[data-theme="glass"\] body::before \{[^}]*position:\s*fixed/);
    expect(css).toMatch(/\[data-theme="glass"\] body::before \{[^}]*inset:\s*0/);
    expect(css).toMatch(/\[data-theme="glass"\] body::before \{[^}]*rgba\(90,\s*120,\s*128,\s*0\.22\)/);
    expect(css).toMatch(/\[data-theme="glass"\] body::before \{[^}]*rgba\(3,\s*218,\s*198,\s*0\.14\)/);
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
      /\[data-theme="glass"\][^{]*MuiChip-filled[^{]*\{[^}]*rgba\(15,\s*118,\s*110,\s*0\.32\)/,
    );
    expect(css).toMatch(/\[data-theme="glass"\][^{]*MuiChip-filled[^{]*\{[^}]*color:\s*#ffffff/);
    expect(css).toMatch(
      /prefers-reduced-transparency:\s*reduce[\s\S]*MuiChip-filled[\s\S]*background-color:\s*#0f766e/,
    );
  });

  it("keeps only the inner Glass hairline on the app bar and bottom nav", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\[data-theme="glass"\] \.app-bar-fixed\.MuiAppBar-root[^{]*\{[^}]*border-top:\s*0/);
    expect(css).toMatch(/\[data-theme="glass"\] \.app-bar-fixed\.MuiAppBar-root[^{]*\{[^}]*border-bottom:\s*1px solid/);
    expect(css).toMatch(/\[data-theme="glass"\] \.bottom-nav[^{]*\{[^}]*border-bottom:\s*0/);
    expect(css).toMatch(/\[data-theme="glass"\] \.bottom-nav[^{]*\{[^}]*border-top:\s*1px solid/);
  });

  it("uses a light Glass blur on buttons and text fields", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\[data-theme="glass"\] \.MuiButton-contained \{[^}]*backdrop-filter:\s*blur\(12px\)/);
    expect(css).toMatch(/\[data-theme="glass"\][\s\S]*MuiOutlinedInput-root[\s\S]*backdrop-filter:\s*blur\(12px\)/);
    expect(css).not.toMatch(/backdrop-filter:\s*blur\(28px\)/);
  });

  it("paints Glass accent controls as see-through teal glass with white labels", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained \{[^}]*linear-gradient\(180deg,\s*rgba\(15,\s*118,\s*110,\s*0\.36\),\s*rgba\(3,\s*80,\s*76,\s*0\.28\)\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained \{[^}]*color:\s*#ffffff/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.list-check[\s\S]*linear-gradient\(180deg,\s*rgba\(15,\s*118,\s*110,\s*0\.34\),\s*rgba\(3,\s*80,\s*76,\s*0\.26\)\)/,
    );
    expect(css).toMatch(/mask-composite:\s*exclude/);
    expect(css).not.toMatch(/\[data-theme="glass"\] \.MuiButton-contained \{[^}]*rgba\(3,\s*218,\s*198,\s*0\.72\)/);
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained \{[^}]*rgba\(255,\s*255,\s*255,\s*0\.10\)/,
    );
  });

  it("gives quiet Glass chips a glass fill and leaves unselected tabs empty", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \{[^}]*background-color:\s*transparent/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \.MuiToggleButton-root \{[^}]*background-image:\s*none/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \.MuiToggleButton-root \{[^}]*background-color:\s*transparent/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \.MuiToggleButton-root \{[^}]*border:\s*0/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-fill \{[^}]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.10\),\s*rgba\(18,\s*18,\s*18,\s*0\.32\)\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \.MuiToggleButton-root\.Mui-selected \{[^}]*background-image:\s*none/,
    );
    expect(css).toMatch(/\[data-theme="glass"\] \.choice-bar \{[^}]*border-radius:\s*16px/);
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-bar \.MuiToggleButton-root \{[^}]*border-radius:\s*10px/,
    );
    expect(css).toMatch(/\[data-theme="glass"\] \.choice-indicator \{[^}]*border-radius:\s*10px/);
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiChip-root \{[^}]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.07\),\s*rgba\(18,\s*18,\s*18,\s*0\.16\)\)/,
    );
  });

  it("keeps disabled Glass buttons on the glass gradient", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained\.Mui-disabled \{[^}]*linear-gradient\(180deg,\s*rgba\(15,\s*118,\s*110,\s*0\.36\),\s*rgba\(3,\s*80,\s*76,\s*0\.28\)\)/,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained\.Mui-disabled \{[^}]*background-image:\s*none/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained\.Mui-disabled \{[^}]*color:\s*rgba\(255,\s*255,\s*255,\s*0\.38\)/,
    );
  });

  it("fades disabled Glass contained buttons with opacity", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained\.Mui-disabled \{[^}]*opacity:\s*0\.5/,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.MuiButton-contained \{[^}]*opacity:\s*0\.5/,
    );
  });

  it("slides the Glass tab fill with the selection rim", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.choice-fill\.is-moving \{[^}]*transition:\s*transform/);
    expect(css).toMatch(/\[data-theme="glass"\] \.choice-fill \{[^}]*display:\s*block/);
  });

  it("paints Glass buttons and dropdowns with the selected-tab gradient", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiIconButton-root \{[^}]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.10\),\s*rgba\(18,\s*18,\s*18,\s*0\.32\)\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiButton-outlined \{[^}]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.10\),\s*rgba\(18,\s*18,\s*18,\s*0\.32\)\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.locale-select \.MuiOutlinedInput-root \{[^}]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.10\),\s*rgba\(18,\s*18,\s*18,\s*0\.32\)\)/,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.MuiButton-outlined \{[^}]*rgba\(15,\s*118,\s*110,\s*0\.36\)/,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.MuiIconButton-root \{[^}]*rgba\(15,\s*118,\s*110,\s*0\.36\)/,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\] \.locale-select \.MuiOutlinedInput-root \{[^}]*rgba\(15,\s*118,\s*110,\s*0\.36\)/,
    );
  });

  it("fills the checked Glass radio dot with the accent color", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\][\s\S]*radio_button_checked[\s\S]*path:last-child[\s\S]*fill:\s*#03DAC6/,
    );
  });

  it("leaves Glass language flags in their own colors", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).not.toMatch(/\.locale-mark svg\s*\{[^}]*filter:\s*grayscale/);
    expect(css).not.toMatch(/\.locale-mark::after\s*\{[^}]*mix-blend-mode:\s*color/);
    expect(css).toMatch(/\[data-theme="glass"\] \.locale-mark \{[^}]*border:\s*1px solid/);
  });

  it("leaves Plain playlist covers and language flags in their own colors", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).not.toMatch(/img\.cover\s*\{[^}]*filter:\s*grayscale/);
    expect(css).not.toMatch(/\.cover-frame:has\(>\s*img\.cover\)::after/);
    expect(css).not.toMatch(/\.locale-mark svg\s*\{[^}]*filter:\s*grayscale/);
    expect(css).not.toMatch(/\.locale-mark::after\s*\{[^}]*mix-blend-mode:\s*color/);
  });

  it("keeps selected Glass cards dark with a teal gradient rim", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\][\s\S]*list-item\[aria-selected="true"\][\s\S]*linear-gradient\(180deg,\s*rgba\(255,\s*255,\s*255,\s*0\.10\),\s*rgba\(18,\s*18,\s*18,\s*0\.32\)\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\][\s\S]*compare-side\.is-chosen[\s\S]*linear-gradient\(135deg,\s*#5eead4,\s*#03DAC6 50%,\s*#0f766e\)/,
    );
    expect(css).toMatch(
      /\[data-theme="glass"\] \.choice-indicator \{[^}]*linear-gradient\(135deg,\s*#5eead4,\s*#03DAC6 50%,\s*#0f766e\)/,
    );
    expect(css).toMatch(/\[data-theme="glass"\] \.choice-indicator \{[^}]*mask-composite:\s*exclude/);
    expect(css).toMatch(/\[data-theme="glass"\] \.MuiButton-contained::after \{[^}]*mask-composite:\s*exclude/);
    expect(css).not.toMatch(
      /\[data-theme="glass"\][\s\S]*list-item\[aria-selected="true"\][^{]*\{[^}]*rgba\(3,\s*218,\s*198,\s*0\.72\)/,
    );
  });

  it("paints a Glass Liked Songs cover with a bottom-to-top gradient", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.cover-liked \{[^}]*background:\s*#014840/);
    expect(css).toMatch(/\[data-theme="glass"\] \.cover-liked \{[^}]*linear-gradient\(\s*to top/);
  });

  it("paints light Plain and Glass with a darker teal accent on white", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\[data-scheme="light"\][\s\S]*--ink-accent:\s*#018786/);
    expect(css).toMatch(/\[data-scheme="light"\][\s\S]*background:\s*#f5f5f5/);
    expect(css).toMatch(/\[data-scheme="light"\]\[data-theme="glass"\][\s\S]*backdrop-filter:\s*blur/);
    expect(css).toMatch(/\[data-scheme="light"\] \.cover-liked \{[^}]*background:\s*#03DAC6/);
    expect(css).toMatch(/\[data-scheme="light"\] \.wait-figure[\s\S]*fill:\s*#f5f5f5/);
    expect(css).toMatch(/\[data-scheme="light"\] \.wait-figure[\s\S]*stroke:\s*#018786/);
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
