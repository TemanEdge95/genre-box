import { render, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AppController } from "../../src/app/controller";
import { createDiscogsSource } from "../../src/genres/discogs/source";
import { Settings } from "../../src/ui/components/Settings";

function storage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("Settings with the real Discogs source", () => {
  for (const defaultCredentials of [undefined, { key: "k", secret: "s" }]) {
    it(`shows the Discogs token field ${defaultCredentials ? "with" : "without"} a built-in key`, () => {
      const discogs = createDiscogsSource({ fetch: vi.fn(), sleep: async () => {}, storage: storage(), defaultCredentials });
      const controller = {
        setup: { label: "Library", fields: [{ id: "id", label: "Library id" }], details: [], getValue: () => "", setValue: () => {}, isConfigured: () => true },
        genreSetups: [discogs],
        exportMemory: async () => ({ version: 1 as const, artistTags: [], groupTags: [], trackTags: [] }),
      } as unknown as AppController;
      const view = within(render(<Settings controller={controller} account={null} locale="en" onLocale={() => {}} onDisconnect={() => {}} />).container);
      expect(view.getByRole("heading", { name: "Discogs" })).toBeTruthy();
      expect(view.getByLabelText(/Discogs personal access token/)).toBeTruthy();
      if (defaultCredentials) {
        expect(view.getByText("Optional. A saved personal token is used instead of the built-in key.")).toBeTruthy();
      } else {
        expect(view.getByText("Save a personal token so Discogs can look up genres.")).toBeTruthy();
        expect(view.queryByText("Optional. A saved personal token is used instead of the built-in key.")).toBeNull();
      }
    });
  }
});
