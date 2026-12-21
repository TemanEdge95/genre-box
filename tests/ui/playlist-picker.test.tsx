import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PlaylistSummary } from "../../src/library/types";
import { PLAYLIST_PAGE_SIZE, PlaylistPicker } from "../../src/ui/components/PlaylistPicker";
import { testBrand } from "../support/brand";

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

function pathBox(d: string) {
  const points = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  const xs = points.filter((_, index) => index % 2 === 0);
  const ys = points.filter((_, index) => index % 2 === 1);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

const playlists: PlaylistSummary[] = [
  { id: "a", name: "Post Punk", description: "", trackCount: 3, canAddTracks: true, imageUrl: "https://images.example/a" },
  { id: "b", name: "Jazz", description: "", trackCount: 1, canAddTracks: true },
];

describe("PlaylistPicker layout", () => {
  it("starts as a list, switches to a grid, and remembers the choice", () => {
    const saved = storage();
    const rendered = render(
      <PlaylistPicker brand={testBrand} playlists={playlists} value="" onChange={() => {}} storage={saved} />,
    );
    const first = within(rendered.container);
    expect(first.getByRole("listbox").className).not.toContain("is-grid");
    const toolbar = first.getByText("2 playlists").closest(".list-toolbar");
    expect(toolbar).toBeTruthy();
    expect(toolbar?.contains(first.getByRole("button", { name: "Show as a grid" }))).toBe(true);
    expect(first.getByRole("button", { name: "Show as a grid" }).querySelector("[data-symbol='format_list_bulleted']")).toBeTruthy();
    expect(toolbar?.compareDocumentPosition(first.getByRole("listbox"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(first.getByText("Type part of a playlist name.")).toBeTruthy();
    const hint = first.getByText("Type part of a playlist name.");
    expect(hint.querySelector("[data-symbol='search']")).toBeTruthy();
    expect(first.getByLabelText("Search playlists").closest(".MuiInputBase-root")?.querySelector("[data-symbol='search']")).toBeNull();
    expect(rendered.container.querySelector("img")?.getAttribute("src")).toBe("https://images.example/a");
    expect(first.getByText("J")).toBeTruthy();
    fireEvent.click(first.getByRole("button", { name: "Show as a grid" }));
    expect(first.getByRole("listbox").className).toContain("is-grid");
    expect(first.getByRole("button", { name: "Show as a list" }).querySelector("[data-symbol='grid_view']")).toBeTruthy();
    expect(saved.getItem("genre-box.playlist-layout")).toBe("grid");

    const again = within(
      render(<PlaylistPicker brand={testBrand} playlists={playlists} value="" onChange={() => {}} storage={saved} />).container,
    );
    expect(again.getByRole("listbox").className).toContain("is-grid");
    fireEvent.click(again.getByRole("button", { name: "Show as a list" }));
    expect(saved.getItem("genre-box.playlist-layout")).toBe("list");
  });

  it("draws a shaded accent cover with a sleeve and disk and no accent strokes for Liked Songs", () => {
    const view = within(
      render(
        <PlaylistPicker
          brand={testBrand}
          playlists={[
            { id: "saved-tracks", name: "Liked Songs", description: "", trackCount: 3, canAddTracks: false },
            { id: "b", name: "Jazz", description: "", trackCount: 1, canAddTracks: true },
          ]}
          value=""
          onChange={() => {}}
          storage={storage()}
        />,
      ).container,
    );
    const liked = view.getByRole("option", { name: /Liked Songs/ });
    const svg = liked.querySelector(".cover-liked svg");
    const paths = [...(svg?.querySelectorAll("path") ?? [])];
    const faces = paths.filter((path) => (path.getAttribute("d")?.match(/L/g) ?? []).length === 3);
    const ring = paths.find((path) => (path.getAttribute("d")?.match(/L/g) ?? []).length > 10);
    const hole = paths.filter((path) => (path.getAttribute("d")?.match(/L/g) ?? []).length > 10)[1];
    expect(liked.querySelector(".cover-liked")).toBeTruthy();
    expect(svg).toBeTruthy();
    expect(faces.length).toBeGreaterThanOrEqual(4);
    expect(svg?.querySelector(".hi")).toBeNull();
    expect(ring).toBeTruthy();
    expect(hole).toBeTruthy();
    const ringBox = pathBox(ring?.getAttribute("d") ?? "");
    const holeBox = pathBox(hole?.getAttribute("d") ?? "");
    const sleeveBox = pathBox(paths.map((path) => path.getAttribute("d") ?? "").join(""));
    expect(sleeveBox.cx).toBeCloseTo(60, 0);
    expect(sleeveBox.cy).toBeCloseTo(60, 0);
    expect(holeBox.w).toBeLessThan(ringBox.w / 2);
    expect(holeBox.h).toBeLessThan(ringBox.h / 2);
    expect(ringBox.w).toBeLessThan(sleeveBox.w);
    expect(ringBox.h).toBeLessThan(sleeveBox.h);
    expect(liked.querySelector(".cover-empty")).toBeNull();
    expect(view.getByRole("option", { name: /Jazz/ }).querySelector(".cover-empty")?.textContent).toBe("J");
  });

  it("outlines the chosen playlist in list layout without a lighter fill", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-item\[aria-selected="true"\]\s*\{[^}]*background:\s*transparent/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-item\[aria-selected="true"\]\s*\{[^}]*outline:\s*var\(--selection-border-width\) solid var\(--mui-palette-primary-main/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-item\[aria-selected="true"\]\s*\{[^}]*outline-offset:\s*calc\(-1 \* var\(--selection-border-width\)\)/s);
    expect(css).not.toMatch(/\.list-item\[aria-selected="true"\]\s*\{[^}]*background:\s*var\(--mui-palette-action-selected/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\)\s*\{[^}]*padding:\s*8px/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-item\s*\{[^}]*border-radius:\s*12px/s);
  });

  it("draws the grid selection border above the playlist cover", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.list\.is-grid \.list-item\[aria-selected="true"\]::after\s*\{[^}]*border:\s*var\(--selection-border-width\) solid/s);
    expect(css).toMatch(/\.list\.is-grid \.list-item\[aria-selected="true"\]::after\s*\{[^}]*z-index:\s*[1-9]/s);
    expect(css).toMatch(/\.list\.is-grid \.list-item\[aria-selected="true"\]::after\s*\{[^}]*pointer-events:\s*none/s);
    expect(css).toMatch(/\.list\.is-grid \.list-check\s*\{[^}]*z-index:\s*[2-9]/s);
    expect(css).not.toMatch(/\.list\.is-grid \.list-item\[aria-selected="true"\]\s*\{[^}]*outline-offset:\s*-2px/s);
  });

  it("marks the chosen playlist with the same check in list and grid", () => {
    const saved = storage();
    const view = within(
      render(<PlaylistPicker brand={testBrand} playlists={playlists} value="a" onChange={() => {}} storage={saved} />).container,
    );
    expect(view.getByRole("option", { name: /Post Punk/ }).querySelector(".list-check")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Show as a grid" }));
    expect(view.getByRole("option", { name: /Post Punk/ }).querySelector(".list-check")).toBeTruthy();
  });

  it("draws one page at a time and keeps the chosen playlist's page", () => {
    const many = Array.from({ length: PLAYLIST_PAGE_SIZE + 1 }, (_, index) => ({
      id: `p${index}`,
      name: `Playlist ${index}`,
      description: "",
      trackCount: 1,
      canAddTracks: true,
    }));
    const view = within(
      render(
        <PlaylistPicker brand={testBrand} playlists={many} value="p24" onChange={() => {}} storage={storage()} />,
      ).container,
    );
    expect(view.getAllByRole("option")).toHaveLength(1);
    expect(view.getByRole("option", { name: /Playlist 24/ }).getAttribute("aria-selected")).toBe("true");
    expect(view.getByText("2 of 2")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Previous" }));
    expect(view.getAllByRole("option")).toHaveLength(PLAYLIST_PAGE_SIZE);
    expect(view.queryByRole("option", { name: /Playlist 24/ })).toBeNull();
    expect((view.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the empty crate when no playlists are loaded", () => {
    const view = within(
      render(<PlaylistPicker brand={testBrand} playlists={[]} value="" onChange={() => {}} storage={storage()} />).container,
    );
    const empty = view.getByText("No playlists loaded yet.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.queryByRole("listbox")).toBeNull();
  });

  it("shows the empty crate when the search matches no playlists", () => {
    const view = within(
      render(<PlaylistPicker brand={testBrand} playlists={playlists} value="" onChange={() => {}} storage={storage()} />).container,
    );
    fireEvent.change(view.getByLabelText("Search playlists"), { target: { value: "zzzz" } });
    const empty = view.getByText("No playlists match your search.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.queryByRole("listbox")).toBeNull();
    expect(view.getByLabelText("Search playlists")).toBeTruthy();
  });

  it("offers a library link on each playlist in the list and the grid", () => {
    const view = within(
      render(<PlaylistPicker brand={testBrand} playlists={playlists} value="" onChange={() => {}} storage={storage()} />).container,
    );
    expect(view.getAllByRole("link", { name: /Open Example Library/ })).toHaveLength(2);
    expect(view.getAllByRole("link", { name: /Open Example Library/ })[0]?.getAttribute("href")).toBe("https://library.example/playlist/a");
    fireEvent.click(view.getByRole("button", { name: "Show as a grid" }));
    expect(view.getAllByRole("link", { name: /Open Example Library/ })).toHaveLength(2);
  });

  it("turns delivered playlist covers black-and-white, then tints them with the accent colors", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/img\.cover\s*\{[^}]*filter:\s*grayscale\(1\)/s);
    expect(css).toMatch(/\.cover-frame:has\(>\s*img\.cover\)::after\s*\{[^}]*mix-blend-mode:\s*color/s);
    expect(css).toMatch(/\.cover-frame:has\(>\s*img\.cover\)::after\s*\{[^}]*#64FFDA/s);
    expect(css).toMatch(/\.cover-frame:has\(>\s*img\.cover\)::after\s*\{[^}]*#03DAC6/s);
    expect(css).toMatch(/\.cover-frame:has\(>\s*img\.cover\)::after\s*\{[^}]*#018786/s);
    const view = within(
      render(<PlaylistPicker brand={testBrand} playlists={playlists} value="" onChange={() => {}} storage={storage()} />).container,
    );
    expect(view.getByRole("option", { name: /Post Punk/ }).querySelector("img.cover")).toBeTruthy();
  });

  it("sizes a list cover to the title and the library link", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-item\s*\{[^}]*align-items:\s*stretch/s);
    expect(css).toMatch(/\.list-item\s*\{[^}]*padding:\s*8px;/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.cover-frame\s*\{[^}]*width:\s*96px/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.cover-frame\s*\{[^}]*height:\s*96px/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-main\s*\{[^}]*min-height:\s*96px/s);
    expect(css).toMatch(/\.list:not\(\.is-grid\) \.list-main\s*\{[^}]*align-content:\s*space-between/s);
    expect(css).toMatch(/\.search-hint\s*\{[^}]*color:\s*inherit/s);
  });
});