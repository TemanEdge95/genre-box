import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { applyTheme } from "../../src/preferences/theme";
import { AppBar } from "../../src/ui/components/AppBar";
import { PlanView } from "../../src/ui/components/PlanView";
import { ReloadGenresIcon, ReloadPlaylistsIcon } from "../../src/ui/components/ReloadIcons";
import { TagChip } from "../../src/ui/components/TagChip";
import { IOS_SYMBOL_PATHS, IOS_SYMBOL_VIEWBOX } from "../../src/ui/iosSymbolPaths";
import { SYMBOL_PATHS } from "../../src/ui/symbolPaths";
import { testBrand } from "../support/brand";
import type { Plan } from "../../src/plan/build";

const SRC = "src";
const SYMBOL_VIEWBOX = "0 -960 960 960";

function sources(dir = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") ? [path] : [];
  });
}

afterEach(() => {
  cleanup();
  applyTheme("plain");
});

const plan: Plan = {
  sourcePlaylistId: "source",
  creates: [],
  rows: [
    {
      key: "t1",
      item: { id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "Artist" }] },
      state: "ready",
      tags: ["#post_punk"],
      suggestions: [],
      destinations: [],
    },
  ],
};

describe("icon style", () => {
  it("keeps Material Icons out of the app chrome", () => {
    const hits = sources().filter((path) => readFileSync(path, "utf8").includes("@mui/icons-material"));
    expect(hits).toEqual([]);
  });

  it("draws app-bar actions as Material Symbols Rounded", () => {
    const view = within(
      render(
        <AppBar
          accountLine={null}
          brand={testBrand}
          showNav
          settingsOpen={false}
          showSettings
          onSettings={() => {}}
          onMainPage={() => {}}
        />,
      ).container,
    );
    const settings = view.getByRole("button", { name: "Settings" }).querySelector("svg");
    expect(settings?.getAttribute("data-symbol")).toBe("settings");
    expect(settings?.getAttribute("viewBox")).toBe(SYMBOL_VIEWBOX);
  });

  it("draws the reload badges from Material Symbols Rounded", () => {
    const playlists = render(<ReloadPlaylistsIcon />).container.querySelector("svg");
    const genres = render(<ReloadGenresIcon />).container.querySelector("svg");
    expect(playlists?.getAttribute("viewBox")).toBe(SYMBOL_VIEWBOX);
    expect(genres?.getAttribute("viewBox")).toBe(SYMBOL_VIEWBOX);
    expect(playlists?.querySelector("[data-symbol='format_list_bulleted']")).toBeTruthy();
    expect(playlists?.querySelector("[data-symbol='refresh']")).toBeTruthy();
    expect(genres?.querySelector("[data-symbol='tag']")).toBeTruthy();
    expect(genres?.querySelector("[data-symbol='refresh']")).toBeTruthy();
  });

  it("draws radio buttons as Material Symbols Rounded", () => {
    const view = within(
      render(
        <PlanView
          plan={plan}
          brand={testBrand}
          filter="ready"
          onFilter={() => {}}
          onSaveRow={async () => {}}
          onRename={async () => {}}
          onAskAgain={async () => {}}
          onRemoveCreate={async () => {}}
          busy={false}
        />,
      ).container,
    );
    const artist = view.getByRole("radio", { name: "All tracks by the same artist" }).closest(".MuiRadio-root");
    const track = view.getByRole("radio", { name: "This track only" }).closest(".MuiRadio-root");
    expect(artist?.querySelector("[data-symbol='radio_button_checked']")).toBeTruthy();
    expect(track?.querySelector("[data-symbol='radio_button_unchecked']")).toBeTruthy();
  });

  it("draws a removable genre chip close mark as Material Symbols Rounded", () => {
    const view = within(
      render(<TagChip tag="#archive" removeLabel="Remove #archive" onRemove={() => {}} />).container,
    );
    const close = view.getByRole("button", { name: "Remove #archive" }).querySelector("svg");
    expect(close?.getAttribute("data-symbol")).toBe("close");
    expect(close?.getAttribute("viewBox")).toBe(SYMBOL_VIEWBOX);
  });

  it("covers every Material symbol name in the iOS outline set", () => {
    expect(Object.keys(IOS_SYMBOL_PATHS).sort()).toEqual(Object.keys(SYMBOL_PATHS).sort());
  });

  it("fills the checked Glass radio dot with the accent color", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="glass"\] \.MuiRadio-root\.Mui-checked \[data-symbol="radio_button_checked"\] path:last-child \{[^}]*fill:\s*#03DAC6/,
    );
  });

  it("draws Glass icons as iOS outline symbols", () => {
    applyTheme("glass");
    const view = within(
      render(
        <AppBar
          accountLine={null}
          brand={testBrand}
          showNav
          settingsOpen={false}
          showSettings
          onSettings={() => {}}
          onMainPage={() => {}}
        />,
      ).container,
    );
    const settings = view.getByRole("button", { name: "Settings" }).querySelector("svg");
    expect(settings?.getAttribute("data-symbol")).toBe("settings");
    expect(settings?.getAttribute("viewBox")).toBe(IOS_SYMBOL_VIEWBOX);
    expect(settings?.querySelector("path")?.getAttribute("fill")).toBe("none");
    expect(settings?.querySelector("path")?.getAttribute("stroke")).toBe("currentColor");
  });

  it("draws Glass reload badges from the iOS outline set", () => {
    applyTheme("glass");
    const playlists = render(<ReloadPlaylistsIcon />).container.querySelector("svg");
    const genres = render(<ReloadGenresIcon />).container.querySelector("svg");
    expect(playlists?.getAttribute("viewBox")).toBe(IOS_SYMBOL_VIEWBOX);
    expect(genres?.getAttribute("viewBox")).toBe(IOS_SYMBOL_VIEWBOX);
    expect(playlists?.querySelector("[data-symbol='format_list_bulleted']")).toBeTruthy();
    expect(playlists?.querySelector("[data-symbol='refresh']")).toBeTruthy();
    expect(genres?.querySelector("[data-symbol='tag']")).toBeTruthy();
    expect(genres?.querySelector("[data-symbol='refresh']")).toBeTruthy();
  });
});
