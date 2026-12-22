import { fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppController } from "../../src/app/controller";
import { App } from "../../src/ui/App";
import { testBrand } from "../support/brand";

function setupController(overrides: Partial<AppController> = {}) {
  let current = "";
  const setup = {
    label: "Example Library",
    fields: [{ id: "id", label: "Example id", hint: "Paste the application id." }],
    details: [{ label: "Redirect address", value: "https://example.test/callback" }],
    setupPage: { href: "https://developer.example.test/dashboard" },
    getValue: () => current,
    setValue: (_id: string, value: string) => {
      current = value.trim();
    },
    isConfigured: () => Boolean(current),
  };
  return {
    setup,
    genreSetups: [] as AppController["genreSetups"],
    tagPlace: "notes",
    brand: testBrand,
    quotaBlockedAt: () => null as number | null,
    quotaRetryAt: () => null,
    async checkQuota() {},
    async getAccount() {
      return null;
    },
    async connect() {},
    async disconnect() {},
    async listPlaylists() {
      return [];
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
    ...overrides,
    setup: { ...setup, ...overrides.setup },
  } satisfies AppController;
}

describe("library setup screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("keeps a new user on the connect screen until they ask to sign in", async () => {
    const view = within(render(<App controller={setupController()} storageAvailable />).container);
    expect(await view.findByRole("button", { name: "Connect Example Library" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Settings" })).toBeNull();
    expect(view.queryByLabelText("Example id")).toBeNull();
  });

  it("opens a setup screen that explains why a client ID is needed", async () => {
    const connect = vi.fn(async () => {});
    const view = within(render(<App controller={setupController({ connect })} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Connect Example Library" }));
    expect(connect).not.toHaveBeenCalled();
    expect(await view.findByRole("heading", { name: "Set up sign-in" })).toBeTruthy();
    expect(view.getByText(/application of your own/i)).toBeTruthy();
    expect(view.queryByRole("button", { name: "Open" })).toBeNull();
    expect(view.queryByLabelText("Example id")).toBeNull();
  });

  it("reveals the next setup need only after the current step", async () => {
    const view = within(render(<App controller={setupController()} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Connect Example Library" }));
    expect(await view.findByRole("heading", { name: "Why this is needed" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Open the developer page" })).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByRole("heading", { name: "Open the developer page" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Open" })).toBeTruthy();
    expect(view.queryByText("https://example.test/callback")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByRole("heading", { name: "Create an application" })).toBeTruthy();
    expect(view.getByText("Redirect address: https://example.test/callback")).toBeTruthy();
    expect(view.queryByLabelText("Example id")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByLabelText("Example id")).toBeTruthy();
  });

  it("opens the library developer page from Open and shows a loader while it starts", async () => {
    const open = vi.fn(() => null);
    vi.stubGlobal("open", open);
    const view = within(render(<App controller={setupController()} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Connect Example Library" }));
    fireEvent.click(await view.findByRole("button", { name: "Continue" }));
    const button = await view.findByRole("button", { name: "Open" });
    fireEvent.click(button);
    expect(open).toHaveBeenCalledWith("https://developer.example.test/dashboard", "_blank", "noopener,noreferrer");
    expect(view.getByRole("button", { name: "Opening the library page." }).classList.contains("MuiButton-loading")).toBe(true);
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Open" }).classList.contains("MuiButton-loading")).toBe(false);
    });
  });

  it("connects from the last step as soon as the client ID is typed", async () => {
    const connect = vi.fn(async () => {});
    const controller = setupController({ connect });
    const view = within(render(<App controller={controller} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Connect Example Library" }));
    fireEvent.click(await view.findByRole("button", { name: "Continue" }));
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByText(/tap Connect/i)).toBeTruthy();
    expect(view.queryByRole("button", { name: "Save" })).toBeNull();
    const connectButton = view.getByRole("button", { name: "Connect Example Library" });
    expect((connectButton as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(view.getByLabelText("Example id"), { target: { value: "mine" } });
    expect((view.getByRole("button", { name: "Connect Example Library" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(view.getByRole("button", { name: "Connect Example Library" }));
    expect(controller.setup.getValue("id")).toBe("mine");
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it("keeps the connect animation without a card and leaves setup in a padded card", async () => {
    const rendered = render(<App controller={setupController()} storageAvailable />);
    const view = within(rendered.container);
    const connectHeading = await view.findByRole("heading", { name: "Sort a playlist by genre" });
    expect(connectHeading.closest(".MuiCard-root")).toBeNull();
    expect(connectHeading.closest(".hero")).toBeTruthy();
    expect(rendered.container.querySelector(".hero .wait-figure")).toBeTruthy();
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.hero-body\s*\{[^}]*padding:\s*16px 16px 24px/s);
    fireEvent.click(view.getByRole("button", { name: "Connect Example Library" }));
    const setupHeading = await view.findByRole("heading", { name: "Set up sign-in" });
    expect(setupHeading.closest(".MuiCard-root")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Why this is needed" }).parentElement?.querySelector("svg")).toBeTruthy();
  });
});
