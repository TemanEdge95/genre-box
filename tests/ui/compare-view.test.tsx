import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { CompareReview } from "../../src/compare/find";
import { COMPARE_PAGE_SIZE, CompareView } from "../../src/ui/components/CompareView";
import { testBrand } from "../support/brand";

afterEach(() => {
  cleanup();
});

const review: CompareReview = {
  groups: [
    {
      artistId: "ada",
      artistName: "Ada",
      sides: [
        { playlistId: "post", playlistName: "Post Punk", tracks: [{ id: "t1", name: "Song" }] },
        { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t2", name: "Live" }] },
      ],
    },
  ],
  choices: {},
};

describe("CompareView", () => {
  it("lists held-back tracks on the artist card and pages that list", () => {
    const held = Array.from({ length: 6 }, (_, index) => ({ id: `h${index + 1}`, name: `Held ${index + 1}` }));
    const view = within(
      render(
        <CompareView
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

  it("offers each playlist the artist is in, and can skip the artist", async () => {
    const choices: Array<[string, string]> = [];
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={(artistId, choice) => choices.push([artistId, choice])}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(view.getByRole("radio", { name: /Post Punk/ }));
    expect(choices).toEqual([]);
    fireEvent.click(view.getByRole("button", { name: "Save choice" }));
    expect(view.getByRole("heading", { name: "Ada" }).closest(".track-slot")?.className).toContain("is-leaving");
    expect(choices).toEqual([]);
    await waitFor(() => expect(choices).toEqual([["ada", "post"]]));
    fireEvent.click(view.getByRole("button", { name: "Skip" }));
    await waitFor(() =>
      expect(choices).toEqual([
        ["ada", "post"],
        ["ada", "skip"],
      ]),
    );
  });

  it("keeps skipped artists on their own list, between ask and ready", () => {
    const skipped: CompareReview = {
      groups: [
        review.groups[0]!,
        {
          artistId: "bea",
          artistName: "Bea",
          sides: [
            { playlistId: "post", playlistName: "Post Punk", tracks: [{ id: "t3", name: "Other" }] },
            { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "t4", name: "More" }] },
          ],
        },
      ],
      choices: { bea: "skip" },
    };
    const ask = within(
      render(
        <CompareView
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
    const tabs = ask.getAllByRole("button").filter((button) => /^(Ask|Skipped|Ready|Creates) /.test(button.getAttribute("aria-label") ?? ""));
    expect(tabs.map((button) => button.getAttribute("aria-label"))).toEqual(["Ask 1", "Skipped 1", "Ready 0", "Creates 0"]);
    expect(tabs[0]?.querySelector(".choice-label")?.textContent).toBe("Ask");
    expect(tabs[0]?.querySelector(".choice-count")?.textContent).toBe("1");
    expect([...(tabs[0]?.querySelector(".choice-copy")?.children ?? [])].map((node) => node.className)).toEqual(["choice-count", "choice-label"]);

    const onlySkipped = within(
      render(
        <CompareView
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
    const skippedCard = onlySkipped.getByRole("heading", { name: "Bea" }).closest(".track-card");
    expect(skippedCard?.classList.contains("is-skipped")).toBe(false);
    expect(onlySkipped.getByRole("radio", { name: /Post Punk/ })).toBeTruthy();
    expect(onlySkipped.getByRole("button", { name: "Save choice" })).toBeTruthy();
  });

  it("keeps Skip and Save choice the same width and height", async () => {
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(view.getByRole("button", { name: "Skip" }).classList.contains("skip-action")).toBe(true);
    expect(view.getByRole("button", { name: "Save choice" }).classList.contains("compare-save")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.skip-action\.MuiButton-root,\s*\.compare-save\.MuiButton-root\s*\{[^}]*flex:\s*1 1 0/s);
    expect(css).toMatch(/\.skip-action\.MuiButton-root,\s*\.compare-save\.MuiButton-root\s*\{[^}]*align-self:\s*stretch/s);
    expect(css).toMatch(/\.track-card \.actions\s*\{[^}]*align-items:\s*stretch/s);
  });

  it("shows five tracks at a time on a compare playlist card", async () => {
    const tracks = Array.from({ length: 6 }, (_, index) => ({
      id: `t${index}`,
      name: `Track ${index}`,
    }));
    const crowded: CompareReview = {
      groups: [
        {
          artistId: "ada",
          artistName: "Ada",
          sides: [
            { playlistId: "post", playlistName: "Post Punk", tracks },
            { playlistId: "rock", playlistName: "Rock", tracks: [{ id: "live", name: "Live" }] },
          ],
        },
      ],
      choices: {},
    };
    const view = within(
      render(
        <CompareView
          review={crowded}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const choice = view.getByRole("radio", { name: "Post Punk" }).closest("label");
    expect(choice?.textContent).toBe("Post Punk");
    const count = view.getByText("6 tracks");
    expect(view.getByText("1 track")).toBeTruthy();
    expect(choice?.contains(count)).toBe(false);
    expect(count.previousElementSibling).toBe(choice);
    expect(count.nextElementSibling?.classList.contains("card-divider")).toBe(true);
    const trackList = count.nextElementSibling?.nextElementSibling;
    expect(trackList?.classList.contains("compare-tracks")).toBe(true);
    expect(within(trackList as HTMLElement).getByText("Track 0")).toBeTruthy();
    expect(within(trackList as HTMLElement).getByText("Track 4")).toBeTruthy();
    expect(within(trackList as HTMLElement).queryByText("Track 5")).toBeNull();
    const pages = view.getByRole("navigation", { name: "Tracks in Post Punk" });
    const next = within(pages).getByRole("button", { name: "Next" });
    expect(next.querySelector("svg")).toBeTruthy();
    expect(next.textContent?.trim()).toBe("");
    fireEvent.click(next);
    expect(view.getByText("Track 5")).toBeTruthy();
    expect(view.queryByText("Track 0")).toBeNull();
    expect((view.getByRole("radio", { name: "Post Punk" }) as HTMLInputElement).checked).toBe(false);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-side\s*\{[^}]*padding:\s*8px 12px 12px/s);
    expect(css).toMatch(/\.compare-track-count\.MuiTypography-root\s*\{[^}]*padding-inline-start:\s*0/s);
    expect(css).not.toMatch(/\.compare-track-count[^{]*\{[^}]*padding-inline-start:\s*50px/s);
    expect(css).toMatch(/\.compare-track-count\.MuiTypography-root\s*\{[^}]*font-size:\s*0\.75rem/s);
    expect(css).toMatch(/\.compare-track-count\.MuiTypography-root\s*\{[^}]*color:\s*var\(--mui-palette-text-secondary/s);
    expect(css).toMatch(/\.compare-tracks\s*\{[^}]*font-size:\s*0\.875rem/s);
    expect(css).toMatch(/\.compare-tracks\s*\{[^}]*color:\s*var\(--mui-palette-text-primary/s);
  });

  it("leaves a short track list without its own pages", () => {
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(view.queryByRole("navigation", { name: "Tracks in Post Punk" })).toBeNull();
    expect(view.queryByRole("navigation", { name: "Tracks in Rock" })).toBeNull();
  });

  it("pages each playlist card on its own", () => {
    const postTracks = Array.from({ length: 6 }, (_, index) => ({ id: `p${index}`, name: `Post ${index}` }));
    const rockTracks = Array.from({ length: 6 }, (_, index) => ({ id: `r${index}`, name: `Rock ${index}` }));
    const crowded: CompareReview = {
      groups: [
        {
          artistId: "ada",
          artistName: "Ada",
          sides: [
            { playlistId: "post", playlistName: "Post Punk", tracks: postTracks },
            { playlistId: "rock", playlistName: "Rock", tracks: rockTracks },
          ],
        },
      ],
      choices: {},
    };
    const view = within(
      render(
        <CompareView
          review={crowded}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(within(view.getByRole("navigation", { name: "Tracks in Post Punk" })).getByRole("button", { name: "Next" }));
    expect(view.getByText("Post 5")).toBeTruthy();
    expect(view.queryByText("Post 0")).toBeNull();
    expect(view.getByText("Rock 0")).toBeTruthy();
    expect(view.queryByText("Rock 5")).toBeNull();
  });

  it("draws one page of compare cards at a time", () => {
    const many: CompareReview = {
      groups: Array.from({ length: COMPARE_PAGE_SIZE + 1 }, (_, index) => ({
        artistId: `a${index}`,
        artistName: `Artist ${index}`,
        sides: [
          { playlistId: "post", playlistName: "Post Punk", tracks: [{ id: `t${index}`, name: "Song" }] },
          { playlistId: "rock", playlistName: "Rock", tracks: [{ id: `u${index}`, name: "Live" }] },
        ],
      })),
      choices: {},
    };
    const view = within(
      render(
        <CompareView
          review={many}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(COMPARE_PAGE_SIZE);
    expect(view.getByRole("heading", { name: "Artist 0" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: `Artist ${COMPARE_PAGE_SIZE}` })).toBeNull();
    expect(view.getByRole("navigation", { name: "Compare pages" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(view.getByRole("heading", { name: `Artist ${COMPARE_PAGE_SIZE}` })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Artist 0" })).toBeNull();
  });

  it("centers the empty-list message", async () => {
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ready"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const empty = view.getByText("Nothing in this list.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    const figure = view.getByRole("img", { name: "An open empty record crate" });
    expect(figure.classList.contains("wait-figure")).toBe(true);
    expect(figure.closest(".empty-list")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.queryByRole("heading", { name: "Ada" })).toBeNull();
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.empty-list\s*\{[^}]*text-align:\s*center/s);
    expect(css).toMatch(/\.empty-list\s*\{[^}]*justify-items:\s*center/s);
  });

  it("shows the empty view on every compare tab that has nothing in it", () => {
    const emptyReview: CompareReview = { groups: [], choices: {} };
    for (const filter of ["ask", "skipped", "ready", "creates"] as const) {
      const others = render(
        <CompareView
          review={review}
          brand={testBrand}
          filter={filter}
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      );
      const withOthers = within(others.container);
      if (filter === "ask") {
        expect(withOthers.queryByText("Nothing in this list.")).toBeNull();
        expect(withOthers.getByRole("heading", { name: "Ada" })).toBeTruthy();
      } else {
        expect(withOthers.getByText("Nothing in this list.")).toBeTruthy();
        expect(withOthers.getByRole("img", { name: "An open empty record crate" })).toBeTruthy();
        expect(withOthers.queryByRole("heading", { name: "Ada" })).toBeNull();
        expect(others.container.querySelector(".track-card")).toBeNull();
      }
      cleanup();

      const empty = render(
        <CompareView
          review={emptyReview}
          brand={testBrand}
          filter={filter}
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      );
      const none = within(empty.container);
      expect(none.getByText("Nothing in this list.")).toBeTruthy();
      expect(none.getByRole("img", { name: "An open empty record crate" })).toBeTruthy();
      expect(empty.container.querySelector(".track-card")).toBeNull();
      cleanup();
    }
  });

  it("puts additional playlist choices under the existing cards and above Skip and Save", async () => {
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const card = view.getByRole("heading", { name: "Ada" }).closest(".track-card") as HTMLElement;
    const sides = card.querySelector(".compare-sides");
    const divider = card.querySelector(".compare-choices-divider");
    const title = view.getByText("Other choices");
    const add = view.getByRole("button", { name: "Add" });
    const actionsDivider = card.querySelector(".compare-actions-divider");
    const actions = card.querySelector(".actions");
    const skip = view.getByRole("button", { name: "Skip" });
    expect(sides?.nextElementSibling).toBe(divider);
    expect(divider?.nextElementSibling).toBe(title);
    expect(title.nextElementSibling?.classList.contains("compare-sides")).toBe(true);
    expect(add.classList.contains("compare-add")).toBe(true);
    expect(add.nextElementSibling).toBe(actionsDivider);
    expect(actionsDivider?.nextElementSibling).toBe(actions);
    expect(add.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.className).toBe(view.getByText("In 2 playlists").className);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-add\.MuiButton-root\s*\{[^}]*width:\s*100%/s);
  });

  it("lays created playlist choices out in the same grid as the existing playlist cards", async () => {
    const view = within(
      render(
        <CompareView
          review={{
            ...review,
            creates: [
              { key: "create-1", name: "My playlist 1", tags: ["#archive1"] },
              { key: "create-2", name: "AAA", tags: [] },
            ],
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
    const grids = card.querySelectorAll(".compare-sides");
    expect(grids).toHaveLength(2);
    const created = view.getByRole("radio", { name: "My playlist 1" }).closest(".compare-side") as HTMLElement;
    const other = view.getByRole("radio", { name: "AAA" }).closest(".compare-side") as HTMLElement;
    expect(grids[1]?.contains(created)).toBe(true);
    expect(grids[1]?.contains(other)).toBe(true);
    expect(created.className).toBe(view.getByRole("radio", { name: "Post Punk" }).closest(".compare-side")?.className);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-sides\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(14rem,\s*1fr\)\)/s);
    expect(css).toMatch(/\.compare-sides\s*\{[^}]*gap:\s*16px/s);
  });

  it("opens a selected draft card from Add and keeps Add visible but disabled", () => {
    const view = within(
      render(
        <CompareView
          review={review}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(view.getByRole("button", { name: "Add" }));
    const add = view.getByLabelText("Playlist name").closest(".track-card")?.querySelector(".compare-add") as HTMLButtonElement;
    expect(add.querySelector("[data-symbol='add']")).toBeTruthy();
    expect(add.disabled).toBe(true);
    const draft = view.getByLabelText("Playlist name").closest(".compare-side") as HTMLElement;
    expect(draft.classList.contains("is-chosen")).toBe(true);
    expect((view.getByRole("radio", { name: "New playlist" }) as HTMLInputElement).checked).toBe(true);
    expect(view.getByLabelText("Genre name")).toBeTruthy();
    expect(add.compareDocumentPosition(draft) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it("saves a new playlist choice and lists it on the creates tab", async () => {
    const created: Array<{ artistId: string; name: string; tags: string[] }> = [];
    const view = within(
      render(
        <CompareView
          review={{ ...review, playlistNames: ["Post Punk", "Rock"] }}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          onCreate={(artistId, playlist) => {
            created.push({ artistId, name: playlist.name, tags: playlist.tags });
            return true;
          }}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(view.getByRole("button", { name: "Add" }));
    fireEvent.change(view.getByLabelText("Playlist name"), { target: { value: "My playlist 1" } });
    fireEvent.change(view.getByLabelText("Genre name"), { target: { value: "archive1" } });
    fireEvent.click(within(view.getByLabelText("Genre name").closest(".add-tag") as HTMLElement).getByRole("button", { name: "Add" }));
    fireEvent.click(view.getByRole("button", { name: "Save choice" }));
    await waitFor(() => expect(created).toEqual([{ artistId: "ada", name: "My playlist 1", tags: ["#archive1"] }]));
  });

  it("refuses a playlist name that already exists in the library", () => {
    const created: string[] = [];
    const view = within(
      render(
        <CompareView
          review={{ ...review, playlistNames: ["Post Punk", "Rock"] }}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={() => {}}
          onCreate={(_artistId, playlist) => {
            created.push(playlist.name);
            return true;
          }}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(view.getByRole("button", { name: "Add" }));
    fireEvent.change(view.getByLabelText("Playlist name"), { target: { value: "Post Punk" } });
    fireEvent.click(view.getByRole("button", { name: "Save choice" }));
    expect(created).toEqual([]);
    expect(view.getByText("A playlist with this name already exists.")).toBeTruthy();
  });

  it("offers a playlist created in this compare and shows it on the creates tab", () => {
    const chosen: Array<[string, string]> = [];
    const withCreate: CompareReview = {
      ...review,
      creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1", "#archive2"] }],
    };
    const ask = within(
      render(
        <CompareView
          review={withCreate}
          brand={testBrand}
          filter="ask"
          onFilter={() => {}}
          onChoose={(artistId, choice) => chosen.push([artistId, choice])}
          busy={false}
        />,
      ).container,
    );
    fireEvent.click(ask.getByRole("radio", { name: "My playlist 1" }));
    fireEvent.click(ask.getByRole("button", { name: "Save choice" }));
    expect(chosen).toEqual([]);
    const creates = within(
      render(
        <CompareView
          review={withCreate}
          brand={testBrand}
          filter="creates"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    expect(creates.getByRole("heading", { name: "Playlists to create" })).toBeTruthy();
    expect(creates.getByDisplayValue("My playlist 1")).toBeTruthy();
    expect(creates.getByText("#archive1")).toBeTruthy();
    expect(creates.getByText("#archive2")).toBeTruthy();
    expect(creates.queryByRole("heading", { name: "Ada" })).toBeNull();
  });

  it("lets a created playlist be edited on the creates tab", () => {
    const updates: Array<{ key: string; name: string; tags: string[] }> = [];
    const view = within(
      render(
        <CompareView
          review={{
            ...review,
            playlistNames: ["Post Punk", "Rock"],
            creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1"] }],
          }}
          brand={testBrand}
          filter="creates"
          onFilter={() => {}}
          onChoose={() => {}}
          onUpdateCreate={(key, playlist) => {
            updates.push({ key, name: playlist.name, tags: playlist.tags });
            return true;
          }}
          busy={false}
        />,
      ).container,
    );
    fireEvent.change(view.getByLabelText("Playlist name for My playlist 1"), { target: { value: "Night mix" } });
    fireEvent.blur(view.getByLabelText("Playlist name for My playlist 1"));
    fireEvent.click(view.getByRole("button", { name: "Remove #archive1" }));
    fireEvent.change(view.getByLabelText("Genre name"), { target: { value: "archive2" } });
    fireEvent.click(view.getByRole("button", { name: "Add" }));
    expect(updates).toEqual([
      { key: "create-1", name: "Night mix", tags: ["#archive1"] },
      { key: "create-1", name: "Night mix", tags: [] },
      { key: "create-1", name: "Night mix", tags: ["#archive2"] },
    ]);
  });

  it("shows a renamed and retagged create on the ask tab", () => {
    const view = render(
      <CompareView
        review={{
          ...review,
          creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1"] }],
        }}
        brand={testBrand}
        filter="ask"
        onFilter={() => {}}
        onChoose={() => {}}
        busy={false}
      />,
    );
    view.rerender(
      <CompareView
        review={{
          ...review,
          creates: [{ key: "create-1", name: "Night mix", tags: ["#archive2"] }],
        }}
        brand={testBrand}
        filter="ask"
        onFilter={() => {}}
        onChoose={() => {}}
        busy={false}
      />,
    );
    const ask = within(view.container);
    expect(ask.getByRole("radio", { name: "Night mix" })).toBeTruthy();
    expect(ask.getByText("#archive2")).toBeTruthy();
    expect(ask.queryByRole("radio", { name: "My playlist 1" })).toBeNull();
    expect(ask.queryByText("#archive1")).toBeNull();
  });

  it("removes a created playlist from the creates tab", () => {
    const removed: string[] = [];
    const view = within(
      render(
        <CompareView
          review={{
            ...review,
            creates: [{ key: "create-1", name: "My playlist 1", tags: ["#archive1"] }],
          }}
          brand={testBrand}
          filter="creates"
          onFilter={() => {}}
          onChoose={() => {}}
          onRemoveCreate={(key) => removed.push(key)}
          busy={false}
        />,
      ).container,
    );
    const remove = view.getByRole("button", { name: "Remove My playlist 1" });
    expect(remove.querySelector(".MuiButton-startIcon")).toBeTruthy();
    expect(remove.querySelector("[data-symbol='delete']")).toBeTruthy();
    fireEvent.click(remove);
    expect(removed).toEqual(["create-1"]);
  });

  it("anchors the creates-tab remove button to the bottom of its card", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-remove\.MuiButton-root\s*\{[^}]*margin-top:\s*auto/s);
  });

  it("gives creates-tab playlist cards extra space above the name field", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-side\.is-create-editor\s*\{[^}]*padding-top:\s*20px/s);
  });

  it("lays creates-tab playlist cards out in the same grid as the compare playlist cards", async () => {
    const view = within(
      render(
        <CompareView
          review={{
            ...review,
            creates: [
              { key: "create-1", name: "My playlist 1", tags: ["#archive1"] },
              { key: "create-2", name: "AAA", tags: ["#bbb"] },
            ],
          }}
          brand={testBrand}
          filter="creates"
          onFilter={() => {}}
          onChoose={() => {}}
          busy={false}
        />,
      ).container,
    );
    const grid = view.getByRole("heading", { name: "Playlists to create" }).parentElement?.querySelector(".compare-sides");
    const first = view.getByDisplayValue("My playlist 1").closest(".compare-side") as HTMLElement;
    const second = view.getByDisplayValue("AAA").closest(".compare-side") as HTMLElement;
    expect(grid?.contains(first)).toBe(true);
    expect(grid?.contains(second)).toBe(true);
    expect(first.classList.contains("compare-side")).toBe(true);
    expect(second.classList.contains("compare-side")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.compare-sides\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(14rem,\s*1fr\)\)/s);
  });
});