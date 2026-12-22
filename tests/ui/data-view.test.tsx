import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AppController } from "../../src/app/controller";
import type { MemoryFile } from "../../src/memory/types";
import { DATA_PAGE_SIZE, DataView, type DataEditor } from "../../src/ui/components/DataView";
import { testBrand } from "../support/brand";

function memory(count: number): MemoryFile {
  return {
    version: 1,
    artistTags: [],
    groupTags: [],
    trackTags: [],
    artistSources: Array.from({ length: count }, (_, index) => ({
      providerId: "library",
      artistId: `a${String(index).padStart(2, "0")}`,
      artistName: `Artist ${String(index).padStart(2, "0")}`,
      playlistTags: ["#post_punk"],
      sourceTags: [],
      updatedAt: "t",
    })),
  };
}

function controller(
  file: MemoryFile,
  saveArtistGenres = vi.fn(async () => {}),
  addArtist = vi.fn(async () => true),
  removeArtist = vi.fn(async () => {}),
): AppController {
  return { exportMemory: async () => file, saveArtistGenres, addArtist, removeArtist, brand: testBrand } as unknown as AppController;
}

describe("DataView", () => {
  it("draws one page of artists at a time", async () => {
    const view = within(render(<DataView controller={controller(memory(DATA_PAGE_SIZE + 1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(DATA_PAGE_SIZE);
    expect(view.queryByRole("heading", { name: `Artist ${String(DATA_PAGE_SIZE).padStart(2, "0")}` })).toBeNull();
    expect(view.getByRole("navigation", { name: "Artist pages" })).toBeTruthy();
    expect(view.getByText("1 of 2")).toBeTruthy();
    expect((view.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(1);
    expect(view.getByRole("heading", { name: `Artist ${String(DATA_PAGE_SIZE).padStart(2, "0")}` })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Artist 00" })).toBeNull();
    expect(view.getByText("2 of 2")).toBeTruthy();
  });

  it("returns to the first page when the search changes", async () => {
    const view = within(render(<DataView controller={controller(memory(DATA_PAGE_SIZE + 1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(view.getByText("2 of 2")).toBeTruthy();
    fireEvent.change(view.getByLabelText("Search saved genres"), { target: { value: "Artist" } });
    expect(view.getByText("1 of 2")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Artist 00" })).toBeTruthy();
  });

  it("hides the pager when every artist fits on one page", async () => {
    const view = within(render(<DataView controller={controller(memory(DATA_PAGE_SIZE))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(DATA_PAGE_SIZE);
    expect(view.queryByRole("navigation", { name: "Artist pages" })).toBeNull();
  });

  it("shows playlist tags and genre tags, and hides saved tags", async () => {
    const file: MemoryFile = {
      version: 1,
      artistTags: [{ providerId: "library", artistId: "ada", artistName: "Ada", tags: ["#saved_only"], updatedAt: "t" }],
      groupTags: [],
      trackTags: [],
      artistSources: [{
        providerId: "library",
        artistId: "ada",
        artistName: "Ada",
        playlistTags: ["#punk_rock"],
        sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
        updatedAt: "t",
      }],
    };
    const view = within(render(<DataView controller={controller(file)} />).container);
    const card = within((await view.findByRole("heading", { name: "Ada" })).closest(".track-card") as HTMLElement);
    expect(card.queryByText("Saved genres")).toBeNull();
    expect(card.getByText("Playlist genres")).toBeTruthy();
    expect(card.getByText("Genres")).toBeTruthy();
    expect(card.getByRole("link", { name: /Open Example Library/ }).getAttribute("href")).toBe("https://library.example/artist/ada");
    expect(card.queryByText("#saved_only")).toBeNull();
    expect(card.getByText("#punk_rock")).toBeTruthy();
    expect(card.getByText("#gothic_rock")).toBeTruthy();
  });

  it("lets genre tags be removed and added, and saves them only when asked", async () => {
    const file: MemoryFile = {
      version: 1,
      artistTags: [],
      groupTags: [],
      trackTags: [],
      artistSources: [{
        providerId: "library",
        artistId: "ada",
        artistName: "Ada",
        playlistTags: ["#punk_rock"],
        sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
        updatedAt: "t",
      }],
    };
    const saveArtistGenres = vi.fn(async () => {});
    let editor: DataEditor | null = null;
    const view = within(render(
      <DataView controller={controller(file, saveArtistGenres)} onEditorChange={(next) => { editor = next; }} />,
    ).container);
    const card = within((await view.findByRole("heading", { name: "Ada" })).closest(".track-card") as HTMLElement);
    expect(card.queryByRole("button", { name: "Remove #punk_rock" })).toBeNull();
    expect(card.getByRole("button", { name: "Remove #gothic_rock" })).toBeTruthy();
    expect(card.getByLabelText("Genre name")).toBeTruthy();
    expect(editor?.dirty).toBe(false);
    fireEvent.click(card.getByRole("button", { name: "Remove #gothic_rock" }));
    expect(card.queryByText("#gothic_rock")).toBeNull();
    expect(editor?.dirty).toBe(true);
    expect(saveArtistGenres).not.toHaveBeenCalled();
    fireEvent.change(card.getByLabelText("Genre name"), { target: { value: "darkwave" } });
    fireEvent.click(card.getByRole("button", { name: "Add", exact: true }));
    expect(card.getByRole("button", { name: "Remove #darkwave" })).toBeTruthy();
    expect(saveArtistGenres).not.toHaveBeenCalled();
    await editor?.save();
    expect(saveArtistGenres).toHaveBeenCalledWith([{ artistId: "ada", tags: ["#darkwave"] }]);
    await expect.poll(() => editor?.dirty).toBe(false);
  });

  it("keeps the Add button in a row with the tag field, with padding under the genre tags", async () => {
    const file: MemoryFile = {
      version: 1,
      artistTags: [],
      groupTags: [],
      trackTags: [],
      artistSources: [{
        providerId: "library",
        artistId: "ada",
        artistName: "Ada",
        playlistTags: ["#punk_rock"],
        sourceTags: [{ tag: "#gothic_rock", weight: 2 }],
        updatedAt: "t",
      }],
    };
    const view = within(render(<DataView controller={controller(file)} />).container);
    const card = within((await view.findByRole("heading", { name: "Ada" })).closest(".track-card") as HTMLElement);
    const field = card.getByLabelText("Genre name");
    const add = card.getByRole("button", { name: "Add", exact: true });
    expect(field.closest(".add-tag")).toBe(add.closest(".add-tag"));
    expect(add.closest(".add-tag")?.classList.contains("is-inline")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.add-tag\.is-inline\s*\{[^}]*flex-wrap:\s*nowrap/s);
    expect(css).toMatch(/\.data-tags \.add-tag\s*\{[^}]*margin-top:\s*16px/s);
  });

  it("shows the empty crate outside the card when nothing is saved", async () => {
    const view = within(render(<DataView controller={controller(memory(0))} />).container);
    const empty = await view.findByText("No saved artists yet.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Saved genres" }).closest(".MuiCard-root")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
  });

  it("shows the empty crate outside the card when the search matches nothing", async () => {
    const view = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.change(view.getByLabelText("Search saved genres"), { target: { value: "jazz" } });
    const empty = view.getByText("No artists match your search.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.queryByRole("heading", { name: "Artist 00" })).toBeNull();
  });

  it("puts a wide Add artist button between search and the artist cards", async () => {
    const view = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    const search = view.getByLabelText("Search saved genres");
    const add = view.getByRole("button", { name: "Add artist" });
    const card = view.getByRole("heading", { name: "Artist 00" });
    expect(search.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.classList.contains("MuiButton-fullWidth")).toBe(true);
    expect(add.querySelector(".MuiButton-startIcon")).toBeTruthy();
  });

  it("draws a divider between Add artist and the artist cards only when a card is shown", async () => {
    const withArtists = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await withArtists.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    const add = withArtists.getByRole("button", { name: "Add artist" });
    const divider = withArtists.getByRole("separator", { name: "Artists" });
    const card = withArtists.getByRole("heading", { name: "Artist 00" });
    expect(add.compareDocumentPosition(divider) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(divider.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.change(withArtists.getByLabelText("Search saved genres"), { target: { value: "jazz" } });
    expect(withArtists.queryByRole("separator", { name: "Artists" })).toBeNull();

    const empty = within(render(<DataView controller={controller(memory(0))} />).container);
    expect(await empty.findByText("No saved artists yet.")).toBeTruthy();
    expect(empty.queryByRole("separator", { name: "Artists" })).toBeNull();
  });

  it("removes an artist from saved genres when asked", async () => {
    let file = memory(2);
    const removeArtist = vi.fn(async (artistId: string) => {
      file = { ...file, artistSources: file.artistSources.filter((record) => record.artistId !== artistId) };
    });
    const view = within(render(<DataView controller={{
      exportMemory: async () => file,
      saveArtistGenres: async () => {},
      addArtist: async () => true,
      removeArtist,
      brand: testBrand,
    } as unknown as AppController} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    const card = within(view.getByRole("heading", { name: "Artist 00" }).closest(".track-card") as HTMLElement);
    const remove = card.getByRole("button", { name: "Remove Artist 00" });
    expect(remove.querySelector("[data-symbol='delete']")).toBeTruthy();
    fireEvent.click(remove);
    await expect.poll(() => view.queryByRole("heading", { name: "Artist 00" })).toBeNull();
    expect(removeArtist).toHaveBeenCalledWith("a00");
    expect(view.getByRole("heading", { name: "Artist 01" })).toBeTruthy();
  });

  it("locks the artist remove button while a new artist is being added", async () => {
    const view = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    const existing = within(view.getByRole("heading", { name: "Artist 00" }).closest(".track-card") as HTMLElement);
    expect((existing.getByRole("button", { name: "Remove Artist 00" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("opens a new artist card, locks the rest of Data, and saves only when asked", async () => {
    const file = memory(1);
    const addArtist = vi.fn(async () => true);
    let editor: DataEditor | null = null;
    const view = within(render(
      <DataView controller={controller(file, vi.fn(async () => {}), addArtist)} onEditorChange={(next) => { editor = next; }} />,
    ).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    expect(editor?.adding).toBe(true);
    expect((view.getByLabelText("Search saved genres") as HTMLInputElement).disabled).toBe(true);
    const existing = within(view.getByRole("heading", { name: "Artist 00" }).closest(".track-card") as HTMLElement);
    expect((existing.getByRole("button", { name: "Add", exact: true }) as HTMLButtonElement).disabled).toBe(true);
    const draft = view.getByLabelText("Artist name").closest(".track-card") as HTMLElement;
    expect(within(draft).queryByText("Playlist genres")).toBeNull();
    expect(within(draft).getByText("Genres")).toBeTruthy();
    expect(editor?.dirty).toBe(false);
    fireEvent.change(view.getByLabelText("Artist name"), { target: { value: "Ploho" } });
    fireEvent.change(within(draft).getByLabelText("Genre name"), { target: { value: "post_punk" } });
    fireEvent.click(within(draft).getByRole("button", { name: "Add", exact: true }));
    expect(within(draft).getByRole("button", { name: "Remove #post_punk" })).toBeTruthy();
    expect(editor?.dirty).toBe(true);
    expect(addArtist).not.toHaveBeenCalled();
    await editor?.save();
    expect(addArtist).toHaveBeenCalledWith({ name: "Ploho", tags: ["#post_punk"] });
  });

  it("keeps the new artist card open when that name is already saved", async () => {
    const addArtist = vi.fn(async () => false);
    let editor: DataEditor | null = null;
    const view = within(render(
      <DataView controller={controller(memory(1), vi.fn(async () => {}), addArtist)} onEditorChange={(next) => { editor = next; }} />,
    ).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    fireEvent.change(view.getByLabelText("Artist name"), { target: { value: "Artist 00" } });
    await editor?.save();
    expect(addArtist).toHaveBeenCalledWith({ name: "Artist 00", tags: [] });
    expect(view.getByLabelText("Artist name")).toBeTruthy();
    await expect.poll(() => view.queryByText("An artist with this name is already saved.")).toBeTruthy();
    expect(editor?.adding).toBe(true);
  });

  it("leaves the new artist card without saving when discard is asked", async () => {
    const addArtist = vi.fn(async () => true);
    let editor: DataEditor | null = null;
    const view = within(render(
      <DataView controller={controller(memory(1), vi.fn(async () => {}), addArtist)} onEditorChange={(next) => { editor = next; }} />,
    ).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    fireEvent.change(view.getByLabelText("Artist name"), { target: { value: "Ploho" } });
    editor?.discard();
    await expect.poll(() => view.queryByLabelText("Artist name")).toBeNull();
    expect(view.getByRole("button", { name: "Add artist" })).toBeTruthy();
    expect((view.getByLabelText("Search saved genres") as HTMLInputElement).disabled).toBe(false);
    expect(addArtist).not.toHaveBeenCalled();
    expect(editor?.adding).toBe(false);
  });

  it("puts an artist count and the Sort layout switch between the divider and the cards", async () => {
    localStorage.removeItem("genre-box.data-layout");
    const view = within(render(<DataView controller={controller(memory(2))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    const divider = view.getByRole("separator", { name: "Artists" });
    const count = view.getByText("2 artists");
    const toggle = view.getByRole("button", { name: "Show as a grid" });
    const card = view.getByRole("heading", { name: "Artist 00" });
    const toolbar = count.closest(".list-toolbar");
    expect(toolbar).toBeTruthy();
    expect(toolbar?.contains(toggle)).toBe(true);
    expect(divider.compareDocumentPosition(toolbar as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((toolbar as Node).compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(view.getByRole("heading", { name: "Artist 00" }).closest(".track-list")?.classList.contains("is-grid")).toBe(false);
    expect(toggle.querySelector("[data-symbol='format_list_bulleted']")).toBeTruthy();
  });

  it("hides the artist count and layout switch when no artist card is shown", async () => {
    const empty = within(render(<DataView controller={controller(memory(0))} />).container);
    expect(await empty.findByText("No saved artists yet.")).toBeTruthy();
    expect(empty.queryByRole("button", { name: "Show as a grid" })).toBeNull();
    expect(empty.queryByText("1 artist")).toBeNull();
    expect(empty.queryByText("0 artists")).toBeNull();

    const view = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    expect(view.getByText("1 artist")).toBeTruthy();
    fireEvent.change(view.getByLabelText("Search saved genres"), { target: { value: "jazz" } });
    expect(view.queryByRole("button", { name: "Show as a grid" })).toBeNull();
    expect(view.queryByText("1 artist")).toBeNull();
  });

  it("switches the artist cards between list and grid and remembers the choice", async () => {
    localStorage.removeItem("genre-box.data-layout");
    const first = within(render(<DataView controller={controller(memory(2))} />).container);
    expect(await first.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.click(first.getByRole("button", { name: "Show as a grid" }));
    expect(first.getByRole("heading", { name: "Artist 00" }).closest(".track-list")?.classList.contains("is-grid")).toBe(true);
    expect(first.getByRole("button", { name: "Show as a list" })).toBeTruthy();
    expect(first.getByRole("button", { name: "Show as a list" }).querySelector("[data-symbol='grid_view']")).toBeTruthy();
    expect(localStorage.getItem("genre-box.data-layout")).toBe("grid");

    const again = within(render(<DataView controller={controller(memory(2))} />).container);
    expect(await again.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    expect(again.getByRole("heading", { name: "Artist 00" }).closest(".track-list")?.classList.contains("is-grid")).toBe(true);
    fireEvent.click(again.getByRole("button", { name: "Show as a list" }));
    expect(again.getByRole("heading", { name: "Artist 00" }).closest(".track-list")?.classList.contains("is-grid")).toBe(false);
    expect(localStorage.getItem("genre-box.data-layout")).toBe("list");

    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.track-list\.is-grid\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(min\(10\.5rem,\s*calc\(50% - 8px\)\),\s*1fr\)\)/s);
    expect(css).toMatch(/\.track-list\.is-grid \.add-tag\.is-inline\s*\{[^}]*flex-wrap:\s*wrap/s);
    expect(css).toMatch(/\.track-list\.is-grid \.add-tag\.is-inline > :first-child\s*\{[^}]*flex:\s*1 1 100%/s);
    expect(css).toMatch(/\.track-list\.is-grid\s*\{[^}]*align-items:\s*stretch/s);
    expect(css).toMatch(/\.track-list\.is-grid \.track-card\s*\{[^}]*height:\s*100%/s);
    expect(css).toMatch(/\.track-list\.is-grid \.track-card \.MuiCardContent-root\s*\{[^}]*display:\s*flex/s);
    expect(css).toMatch(/\.track-list\.is-grid \.data-tags \.add-tag\s*\{[^}]*margin-top:\s*auto/s);
  });

  it("sizes a grid page from the column count so the last row is full", async () => {
    const { dataGridPageSize } = await import("../../src/ui/components/DataView");
    expect(dataGridPageSize(1)).toBe(DATA_PAGE_SIZE);
    expect(dataGridPageSize(2)).toBe(8);
    expect(dataGridPageSize(3)).toBe(6);
    expect(dataGridPageSize(4)).toBe(8);
    expect(dataGridPageSize(5)).toBe(5);

    localStorage.setItem("genre-box.data-layout", "grid");
    const original = window.getComputedStyle;
    window.getComputedStyle = ((element: Element, pseudo?: string | null) => {
      const style = original(element, pseudo);
      if (element instanceof HTMLElement && element.classList.contains("is-grid")) {
        Object.defineProperty(style, "gridTemplateColumns", {
          configurable: true,
          get: () => "100px 100px 100px",
        });
      }
      return style;
    }) as typeof window.getComputedStyle;
    try {
      const view = within(render(<DataView controller={controller(memory(7))} />).container);
      expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
      expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(6);
      expect(view.queryByRole("heading", { name: "Artist 06" })).toBeNull();
      expect(view.getByRole("navigation", { name: "Artist pages" })).toBeTruthy();
      fireEvent.click(view.getByRole("button", { name: "Next" }));
      expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(1);
      expect(view.getByRole("heading", { name: "Artist 06" })).toBeTruthy();
    } finally {
      window.getComputedStyle = original;
      localStorage.removeItem("genre-box.data-layout");
    }
  });
});
