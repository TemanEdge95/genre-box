import { render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";

const controller = {
  setup: {
    label: "Example Library",
    fields: [],
    details: [],
    getValue: () => "",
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
    return { providerId: "example", providerLabel: "Example Library", userLabel: "Listener" };
  },
  async connect() {},
  async disconnect() {},
  async listPlaylists() {
    return [];
  },
  savedAccount: () => null,
  rememberAccount() {},
  isStopped: () => false,
  resume() {},
  async loadDraft() {
    return null;
  },
  lastResult: () => null,
  async loadCompare() {
    return null;
  },
  lastCompareResult: () => null,
  async loadMove() {
    return null;
  },
  lastMoveResult: () => null,
} as unknown as AppController;

afterEach(() => {
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("app update screen", () => {
  it("asks the user to wait while the app is updating", async () => {
    const listeners = new Map<string, Set<() => void>>();
    const registration = {
      installing: { state: "installing", addEventListener() {}, postMessage() {} },
      waiting: null,
      update: vi.fn(async () => undefined),
      addEventListener(type: string, listener: () => void) {
        const set = listeners.get(type) ?? new Set();
        set.add(listener);
        listeners.set(type, set);
      },
    };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        controller: {},
        register: vi.fn(async () => registration),
        getRegistration: vi.fn(async () => registration),
        addEventListener() {},
      },
    });
    const view = within(render(<App controller={controller} storageAvailable />).container);
    await Promise.resolve();
    for (const listener of listeners.get("updatefound") ?? []) listener();
    expect(await view.findByText("The app is updating. Please wait.")).toBeTruthy();
    expect(view.getByRole("img", { name: "Each sleeve lifts out of the crate and a new sleeve drops into the same slot" })).toBeTruthy();
    expect(view.queryByRole("img", { name: "A vinyl record turning on a turntable" })).toBeNull();
  });

  it("covers the app bar while the app is updating", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    const block = css.match(/\.app-update\s*\{[^}]+\}/)?.[0] ?? "";
    const zIndex = Number(block.match(/z-index:\s*(\d+)/)?.[1] ?? "0");
    expect(zIndex).toBeGreaterThanOrEqual(1100);
  });
});
