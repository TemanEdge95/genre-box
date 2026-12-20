import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AppController } from "../../src/app/controller";
import type { MemoryFile } from "../../src/memory/types";
import { DATA_PAGE_SIZE, DataView } from "../../src/ui/components/DataView";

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

function controller(file: MemoryFile): AppController {
  return { exportMemory: async () => file } as unknown as AppController;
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
    fireEvent.change(view.getByLabelText("Search saved tags"), { target: { value: "Artist" } });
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
    expect(card.queryByText("Saved tags")).toBeNull();
    expect(card.getByText("Playlist tags")).toBeTruthy();
    expect(card.getByText("Genre tags")).toBeTruthy();
    expect(card.queryByText("#saved_only")).toBeNull();
    expect(card.getByText("#punk_rock")).toBeTruthy();
    expect(card.getByText("#gothic_rock")).toBeTruthy();
  });

  it("shows the empty crate outside the card when nothing is saved", async () => {
    const view = within(render(<DataView controller={controller(memory(0))} />).container);
    const empty = await view.findByText("No saved artists yet.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Saved tags" }).closest(".MuiCard-root")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
  });

  it("shows the empty crate outside the card when the search matches nothing", async () => {
    const view = within(render(<DataView controller={controller(memory(1))} />).container);
    expect(await view.findByRole("heading", { name: "Artist 00" })).toBeTruthy();
    fireEvent.change(view.getByLabelText("Search saved tags"), { target: { value: "jazz" } });
    const empty = view.getByText("No artists match your search.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.queryByRole("heading", { name: "Artist 00" })).toBeNull();
  });
});
