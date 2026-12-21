import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Settings } from "../../src/ui/components/Settings";
import type { AppController } from "../../src/app/controller";
import { testBrand } from "../support/brand";

function controller(light = true) {
  let on = light;
  return {
    setup: {
      label: "Example Library",
      fields: [],
      details: [],
      getValue: () => "",
      setValue: () => {},
      isConfigured: () => true,
    },
    genreSetups: [],
    brand: testBrand,
    lightLoads: () => on,
    setLightLoads: (next: boolean) => {
      on = next;
    },
    clearSavedData: vi.fn(async () => {}),
    exportMemory: async () => ({ version: 1 as const, artistTags: [], groupTags: [], trackTags: [], artistSources: [] }),
    importMemory: async () => {},
  } as unknown as AppController;
}

describe("Settings loading", () => {
  it("explains light loads and lets the switch turn them off", () => {
    const app = controller(true);
    const view = within(render(<Settings controller={app} account={null} locale="en" onLocale={() => {}} onDisconnect={() => {}} />).container);
    expect(view.getByRole("heading", { name: "Loading" })).toBeTruthy();
    expect(view.getByRole("switch", { name: "Use light-weighted loads" })).toHaveProperty("checked", true);
    expect(view.getByText(/reuses playlists, tracks, and genres already saved/i)).toBeTruthy();
    fireEvent.click(view.getByRole("switch", { name: "Use light-weighted loads" }));
    expect(app.lightLoads()).toBe(false);
    expect(view.getByText(/asks the library again for playlists and tracks/i)).toBeTruthy();
  });

  it("draws the light-load switch like an outlined button", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.symbol-switch\s*\{[^}]*height:\s*40px/s);
    expect(css).toMatch(/\.symbol-switch\s*\{[^}]*border:\s*var\(--selection-border-width\) solid/s);
    expect(css).toMatch(/\.symbol-switch\s*\{[^}]*border-radius:\s*12px/s);
    expect(css).toMatch(/\.symbol-switch\.is-on\s*\{[^}]*border-color:\s*var\(--mui-palette-primary-main,\s*#03DAC6\)/s);
    expect(css).toMatch(/\.symbol-switch\.is-on\s*\{[^}]*color:\s*var\(--mui-palette-primary-main,\s*#03DAC6\)/s);
    expect(css).toMatch(/\.settings-memory \.MuiFormControlLabel-root\s*\{[^}]*margin-left:\s*0/s);
    const app = controller(true);
    const view = within(render(<Settings controller={app} account={null} locale="en" onLocale={() => {}} onDisconnect={() => {}} />).container);
    const on = view.getByRole("switch", { name: "Use light-weighted loads" });
    const control = on.closest(".symbol-switch");
    expect(control?.querySelector(".symbol-switch-thumb")).toBeTruthy();
    expect(control?.querySelector("[data-symbol='toggle_on']")).toBeNull();
    fireEvent.click(on);
    expect(view.getByRole("switch", { name: "Use light-weighted loads" }).closest(".symbol-switch")?.classList.contains("is-on")).toBe(false);
  });

  it("asks before clearing saved data, and clears only after the user agrees", async () => {
    const app = controller(true);
    const cleared = vi.fn(async () => {});
    const view = within(
      render(
        <Settings
          controller={app}
          account={null}
          locale="en"
          onLocale={() => {}}
          onDisconnect={() => {}}
          onCleared={cleared}
        />,
      ).container,
    );
    fireEvent.click(view.getByRole("button", { name: "Clear all data" }));
    expect(app.clearSavedData).not.toHaveBeenCalled();
    const ask = screen.getByRole("dialog");
    expect(within(ask).getByText(/Clear all saved playlists, genres, and unfinished work/i)).toBeTruthy();
    fireEvent.click(within(ask).getByRole("button", { name: "Keep data" }));
    expect(app.clearSavedData).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(view.getByRole("button", { name: "Clear all data" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Clear all data" }));
    await expect.poll(() => vi.mocked(app.clearSavedData).mock.calls.length).toBe(1);
    await expect.poll(() => cleared.mock.calls.length).toBe(1);
  });
});
