import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";

const controller = {
  libraryLabel: "Example Library",
  genreLabel: "Example Genres",
  redirectUri: "http://localhost/callback",
  async getAccount() {
    return null;
  },
  async connect() {},
  async disconnect() {},
  async listPlaylists() {
    return [];
  },
  getClientId: () => "client",
  setClientId: () => {},
  getGenreKey: () => null,
  setGenreKey: () => {},
  async exportMemory() {
    return { version: 1 as const, artistTags: [], groupTags: [], trackTags: [] };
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
  lastResult: () => null,
} satisfies AppController;

describe("App", () => {
  it("names the library from the controller", async () => {
    render(<App controller={controller} storageAvailable />);
    expect(await screen.findByRole("button", { name: "Connect Example Library" })).toBeTruthy();
  });

  it("blocks the app when local storage cannot remember tags", () => {
    render(<App controller={null} storageAvailable={false} />);
    expect(screen.getByText(/cannot remember tags/i)).toBeTruthy();
  });
});
