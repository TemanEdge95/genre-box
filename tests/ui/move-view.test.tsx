import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MoveReview } from "../../src/compare/find";
import { MoveView } from "../../src/ui/components/MoveView";
import { testBrand } from "../support/brand";

afterEach(() => {
  cleanup();
});

const review: MoveReview = {
  groups: [
    {
      artistId: "ada",
      artistName: "Ada",
      sides: [
        { playlistId: "wave", playlistName: "New Wave", tracks: [{ id: "t1", name: "Song" }], tags: ["#new_wave"] },
        { playlistId: "synth", playlistName: "Synth-pop", tracks: [{ id: "t2", name: "Live" }], tags: ["#synth_pop"] },
      ],
    },
  ],
  choices: {},
  destinations: [
    { playlistId: "wave", playlistName: "New Wave", tags: ["#new_wave"] },
    { playlistId: "synth", playlistName: "Synth-pop", tags: ["#synth_pop"] },
    { playlistId: "rock", playlistName: "Rock", tags: ["#rock"] },
  ],
};

describe("MoveView", () => {
  it("lists held-back tracks on the artist card and pages that list", () => {
    const held = Array.from({ length: 6 }, (_, index) => ({ id: `h${index + 1}`, name: `Held ${index + 1}` }));
    const view = within(
      render(
        <MoveView
          review={{
            ...review,
            groups: [{ ...review.groups[0]!, heldTracks: held }],
          }}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(view.getByText("These tracks stay where they are because they are already in a playlist with an excluded genre.")).toBeTruthy();
    expect(view.getByText("Held 1")).toBeTruthy();
    expect(view.queryByText("Held 6")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(view.getByText("Held 6")).toBeTruthy();
  });

  it("shows saved artist genres under the name, with a divider before the playlist count", () => {
    const view = within(
      render(
        <MoveView
          review={{
            ...review,
            groups: [{
              ...review.groups[0]!,
              sourceTags: ["#gothic_rock"],
            }],
          }}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const card = view.getByRole("heading", { name: "Ada" }).closest(".track-card") as HTMLElement;
    const body = within(card);
    expect(body.queryByText("Playlist genres")).toBeNull();
    expect(body.getByText("Genres")).toBeTruthy();
    expect(body.getByText("#gothic_rock")).toBeTruthy();
    const text = card.textContent ?? "";
    expect(text.indexOf("Ada")).toBeLessThan(text.indexOf("Genres"));
    expect(text.indexOf("Genres")).toBeLessThan(text.indexOf("In 2 playlists"));
    const name = body.getByRole("heading", { name: "Ada" });
    const genres = body.getByText("Genres");
    const count = body.getByText("In 2 playlists");
    const dividerBeforeGenres = [...card.querySelectorAll("hr.card-divider")].find((node) => {
      const afterName = Boolean(name.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
      const beforeGenres = Boolean(node.compareDocumentPosition(genres) & Node.DOCUMENT_POSITION_FOLLOWING);
      return afterName && beforeGenres;
    });
    expect(dividerBeforeGenres).toBeUndefined();
    const divider = [...card.querySelectorAll("hr.card-divider")].find((node) => {
      const afterGenres = Boolean(genres.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
      const beforeCount = Boolean(node.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING);
      return afterGenres && beforeCount;
    });
    expect(divider).toBeTruthy();
  });

  it("shows None when the artist has no saved genres", () => {
    const view = within(
      render(
        <MoveView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const card = within(view.getByRole("heading", { name: "Ada" }).closest(".track-card") as HTMLElement);
    expect(card.queryByText("Playlist genres")).toBeNull();
    expect(card.getByText("Genres")).toBeTruthy();
    expect(card.getAllByText("None")).toHaveLength(1);
  });

  it("lists where the artist is, with each playlist's genres, and offers every tagged playlist", async () => {
    const choices: Array<[string, string]> = [];
    const view = within(
      render(
        <MoveView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={(artistId, choice) => choices.push([artistId, choice])}
          busy={false}
        />,
      ).container,
    );
    expect(view.getByRole("heading", { name: "Ada" })).toBeTruthy();
    expect(view.getByText("In 2 playlists")).toBeTruthy();
    expect(view.getAllByText("New Wave").length).toBeGreaterThan(0);
    expect(view.getAllByText("#new_wave").length).toBeGreaterThan(0);
    expect(view.getAllByText("Synth-pop").length).toBeGreaterThan(0);
    expect(view.getAllByText("#synth_pop").length).toBeGreaterThan(0);
    const title = view.getByRole("heading", { name: "Move to" });
    expect(title.querySelector("[data-symbol='arrow_downward']")).toBeTruthy();
    expect(title.closest(".track-card")?.querySelectorAll(".compare-choices-divider")).toHaveLength(1);
    const select = view.getByRole("combobox", { name: "Move to" });
    expect(select.closest(".locale-select")).toBeTruthy();
    expect(select.closest(".move-select")).toBeTruthy();
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.move-select \.MuiOutlinedInput-notchedOutline,[\s\S]*?border:\s*0/);
    expect(css).toMatch(/\.move-select[^{]*\.MuiSelect-select[^{]*\{[^}]*padding:\s*0/s);
    expect(css).toMatch(/\.move-select \.MuiSelect-icon\s*\{[^}]*right:\s*16px/s);
    expect(css).toMatch(/\.move-playlist-pager\.MuiListSubheader-root\s*\{[^}]*display:\s*grid/s);
    expect(css).toMatch(/\.move-playlist-pager\.MuiListSubheader-root\s*\{[^}]*grid-template-columns:\s*1fr auto 1fr/s);
    expect(select.querySelector(".compare-side")).toBeTruthy();
    expect(select.textContent).toContain("New Wave");
    expect(view.getByRole("radio", { name: "New Wave" })).toHaveProperty("checked", true);
    fireEvent.mouseDown(select);
    const menu = within(document.body).getByRole("listbox");
    expect(menu.closest(".locale-menu")).toBeTruthy();
    expect(menu.classList.contains("compare-sides")).toBe(true);
    const rock = within(menu).getByRole("option", { name: /Rock/ });
    expect(rock.querySelector(".compare-side")).toBeTruthy();
    expect(within(rock).getByRole("radio", { name: "Rock" })).toHaveProperty("checked", false);
    expect(within(menu).getByText("Not in this playlist yet")).toBeTruthy();
    fireEvent.click(rock);
    expect(choices).toEqual([]);
    fireEvent.click(view.getByRole("button", { name: "Save choice" }));
    expect(choices).toEqual([]);
    await waitFor(() => expect(choices).toEqual([["ada", "rock"]]));
    fireEvent.click(view.getByRole("button", { name: "Skip" }));
    await waitFor(() =>
      expect(choices).toEqual([
        ["ada", "rock"],
        ["ada", "skip"],
      ]),
    );
  });

  it("selects the first playlist, filters the menu, and clears the dropdown when another choice is selected", () => {
    const withCreate: MoveReview = {
      ...review,
      creates: [{ key: "create-1", name: "Night mix", tags: ["#archive1"] }],
    };
    const view = within(
      render(
        <MoveView
          review={withCreate}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const select = view.getByRole("combobox", { name: "Move to" });
    expect((view.getByRole("button", { name: "Save choice" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.mouseDown(select);
    const menu = within(document.body).getByRole("listbox");
    expect(within(menu).getByRole("radio", { name: "New Wave" })).toHaveProperty("checked", true);
    expect(within(menu).getByRole("option", { name: /New Wave/ }).querySelector(".compare-side.is-chosen")).toBeTruthy();
    fireEvent.change(within(document.body).getByRole("searchbox", { name: "Search playlists" }), { target: { value: "rock" } });
    expect(within(menu).queryByRole("option", { name: /New Wave/ })).toBeNull();
    expect(within(menu).getByRole("option", { name: /Rock/ })).toBeTruthy();
    fireEvent.click(within(menu).getByRole("option", { name: /Rock/ }));
    expect(select.textContent).toContain("Rock");
    expect(view.getByRole("radio", { name: "Rock" })).toHaveProperty("checked", true);
    fireEvent.click(view.getByText("Night mix"));
    expect(view.getByRole("radio", { name: "Night mix" })).toHaveProperty("checked", true);
    expect(select.textContent).not.toContain("Rock");
    expect(select.textContent).toContain("Choose a playlist");
    expect(view.queryByRole("radio", { name: "Rock" })).toBeNull();
    expect(select.querySelector(".compare-side.is-chosen")).toBeNull();
    fireEvent.mouseDown(select);
    const again = within(document.body).getByRole("listbox");
    expect(within(again).getByRole("radio", { name: "Rock" })).toHaveProperty("checked", false);
    expect(within(again).getByRole("radio", { name: "New Wave" })).toHaveProperty("checked", false);
    expect(again.querySelector(".compare-side.is-chosen")).toBeNull();
    fireEvent.click(within(again).getByRole("option", { name: /Rock/ }));
    expect(select.textContent).toContain("Rock");
    expect(view.getByRole("radio", { name: "Rock" })).toHaveProperty("checked", true);
    expect(view.getByRole("radio", { name: "Night mix" })).toHaveProperty("checked", false);
  });

  it("clears the dropdown when a new playlist is added", () => {
    const view = within(
      render(
        <MoveView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const select = view.getByRole("combobox", { name: "Move to" });
    expect(select.textContent).toContain("New Wave");
    fireEvent.click(view.getByRole("button", { name: "Add" }));
    expect(view.getByRole("radio", { name: "New playlist" })).toHaveProperty("checked", true);
    expect(select.textContent).not.toContain("New Wave");
    expect(select.textContent).toContain("Choose a playlist");
    expect(view.queryByRole("radio", { name: "New Wave" })).toBeNull();
    fireEvent.mouseDown(select);
    fireEvent.click(within(document.body).getByRole("option", { name: /New Wave/ }));
    expect(select.textContent).toContain("New Wave");
    expect(view.getByRole("radio", { name: "New Wave" })).toHaveProperty("checked", true);
    expect(view.getByRole("radio", { name: "New playlist" })).toHaveProperty("checked", false);
  });

  it("pages the playlist grid inside the dropdown", () => {
    const many: MoveReview = {
      ...review,
      destinations: [
        ...review.destinations,
        { playlistId: "dark", playlistName: "Darkwave", tags: ["#darkwave"] },
        { playlistId: "cold", playlistName: "Coldwave", tags: ["#coldwave"] },
        { playlistId: "goth", playlistName: "Gothic", tags: ["#gothic"] },
        { playlistId: "post", playlistName: "Post-punk", tags: ["#post_punk"] },
      ],
    };
    const view = within(
      render(
        <MoveView
          review={many}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    fireEvent.mouseDown(view.getByRole("combobox", { name: "Move to" }));
    const menu = within(document.body).getByRole("listbox");
    expect(within(menu).getByRole("option", { name: /New Wave/ })).toBeTruthy();
    expect(within(menu).queryByRole("option", { name: /Post-punk/ })).toBeNull();
    const pager = document.body.querySelector(".move-playlist-pager");
    expect(pager?.firstElementChild?.textContent).toBe("Previous");
    expect(pager?.lastElementChild?.textContent).toBe("Next");
    fireEvent.click(within(document.body).getByRole("button", { name: "Next" }));
    expect(within(document.body).getByRole("listbox")).toBeTruthy();
    expect(within(document.body).getByRole("option", { name: /Post-punk/ })).toBeTruthy();
    expect(within(document.body).queryByRole("option", { name: /New Wave/ })).toBeNull();
  });

  it("gives the Move search an opaque background on Plain", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(
      /\[data-theme="plain"\]\s*\.move-playlist-search\.MuiListSubheader-root\s*\{[^}]*background:\s*#1E1E1E/s,
    );
    expect(css).not.toMatch(
      /\[data-theme="glass"\]\s*\.move-playlist-search\.MuiListSubheader-root\s*\{[^}]*background:\s*#1E1E1E/s,
    );
  });

  it("keeps skipped artists on their own list, between ask and ready", () => {
    const skipped: MoveReview = {
      ...review,
      groups: [
        review.groups[0]!,
        {
          artistId: "bea",
          artistName: "Bea",
          sides: [{ playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t3", name: "Other" }], tags: ["#rock"] }],
        },
      ],
      choices: { bea: "skip" },
    };
    const ask = within(
      render(
        <MoveView
          review={skipped}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(ask.getByRole("heading", { name: "Ada" })).toBeTruthy();
    expect(ask.queryByRole("heading", { name: "Bea" })).toBeNull();
    const onlySkipped = within(
      render(
        <MoveView
          review={skipped}
          brand={testBrand}
          filter="skipped"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(onlySkipped.getByRole("heading", { name: "Bea" })).toBeTruthy();
    expect(onlySkipped.queryByRole("heading", { name: "Ada" })).toBeNull();
  });
});
