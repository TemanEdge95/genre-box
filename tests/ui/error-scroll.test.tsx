import { cleanup, render, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/ui/App";
import { ResultView } from "../../src/ui/components/ResultView";
import type { AppController } from "../../src/app/controller";
import { testBrand } from "../support/brand";

const scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  scrollIntoView.mockReset();
});

HTMLElement.prototype.scrollIntoView = scrollIntoView;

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
    throw new Error("Playlists could not be loaded.");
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
  isStopped: () => false,
  stop() {},
  resume() {},
  savedAccount: () => null,
  rememberAccount() {},
  lastResult: () => null,
  lastCompareResult: () => null,
  lastMoveResult: () => null,
  async loadDraft() {
    return null;
  },
  async loadCompare() {
    return null;
  },
  async loadMove() {
    return null;
  },
  needsQuotaCheck: () => true,
  lightLoads: () => false,
} as unknown as AppController;

describe("error alerts scroll into view", () => {
  it("scrolls a result error alert into view", async () => {
    render(
      <ResultView
        result={{
          created: [],
          added: [],
          alreadyPresent: [],
          failed: [{ playlistId: "p", trackIds: ["t1"], message: "Could not add the track." }],
        }}
        onRetry={async () => {}}
      />,
    );
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });

  it("scrolls the main error alert into view", async () => {
    const view = within(render(<App controller={controller} storageAvailable />).container);
    expect(await view.findByRole("alert")).toBeTruthy();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });

  it("does not scroll a success notice into view", async () => {
    render(
      <ResultView
        result={{ created: [], added: [], alreadyPresent: [], failed: [] }}
        onRetry={async () => {}}
      />,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("scrolls the storage error into view", async () => {
    render(<App controller={null} storageAvailable={false} />);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });
});
