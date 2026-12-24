import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Plan } from "../../src/plan/build";
import { PLAN_PAGE_SIZE, PlanView } from "../../src/ui/components/PlanView";
import { testBrand } from "../support/brand";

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
      destinations: [{ kind: "existing", playlistId: "dest", name: "Dest", alreadyPresent: false }],
    },
  ],
};

const noop = {
  onFilter: () => {},
  onSaveRow: async () => {},
  onRename: async () => {},
  onAskAgain: async () => {},
  onRemoveCreate: async () => {},
  busy: false,
};

describe("PlanView lookup notice", () => {
  it("says when genres could not be loaded for some artists, and says nothing otherwise", () => {
    const failed = within(
      render(<PlanView plan={{ ...plan, lookupFailed: 3 }} brand={testBrand} filter="ready" {...noop} />).container,
    );
    expect(failed.getByText(/3 artists/)).toBeTruthy();
    const fine = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    expect(fine.queryByText(/Could not load genres/)).toBeNull();
    expect(fine.getByText("Use a hashtag, such as #post_punk.")).toBeTruthy();
    expect(fine.getByRole("heading", { name: "Artist" }).closest(".MuiCard-root")).toBeTruthy();
  });

  it("keeps the filter tabs outside the background card, like the compare plan", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    expect(view.getByRole("button", { name: /Ready/ }).closest(".MuiCard-root")).toBeNull();
    expect(view.getByRole("heading", { name: "Artist" }).closest(".MuiCard-root")).toBeTruthy();
  });

  it("gives cards on the background card the outlined look of a compare artist card", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    const card = view.getByRole("heading", { name: "Artist" }).closest(".track-card");
    expect(card?.classList.contains("MuiPaper-outlined")).toBe(true);
  });

  it("puts a profile icon on an artist card and a disk icon on a track card", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    expect(view.getByRole("heading", { name: "Artist" }).querySelector("[data-symbol='account_circle']")).toBeTruthy();
    fireEvent.click(view.getByRole("radio", { name: "This track only" }));
    expect(view.getByRole("heading", { name: "Song" }).querySelector("[data-symbol='album']")).toBeTruthy();
  });

  it("draws a divider between the scope choice and the cards when the list is not empty", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    const scope = view.getByRole("radio", { name: "All tracks by the same artist" }).closest(".scope");
    const divider = scope?.parentElement?.querySelector(".plan-scope-divider");
    expect(divider).toBeTruthy();
    expect(scope?.compareDocumentPosition(divider as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(divider?.compareDocumentPosition(view.getByRole("heading", { name: "Artist" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const emptyRender = render(<PlanView plan={plan} brand={testBrand} filter="ask" {...noop} />);
    expect(emptyRender.container.querySelector(".plan-scope-divider")).toBeNull();
  });

  it("opens the artist from an artist card and the song from a track card", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    expect(view.getAllByRole("link", { name: /Open Example Library/ })).toHaveLength(1);
    expect(view.getByRole("link", { name: /Open Example Library/ }).getAttribute("href")).toBe("https://library.example/artist/a");
    fireEvent.click(view.getByRole("radio", { name: "This track only" }));
    expect(view.getAllByRole("link", { name: /Open Example Library/ })).toHaveLength(1);
    expect(view.getByRole("link", { name: /Open Example Library/ }).getAttribute("href")).toBe("https://library.example/track/t1");
    expect(view.getByRole("link", { name: "Dest" }).getAttribute("href")).toBe("https://library.example/playlist/dest");
  });

  it("paints nested plan cards with the same surface as the card they sit on", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.plan-card \.MuiPaper-outlined\s*\{[^}]*background:\s*transparent/s);
    const creating = {
      ...plan,
      creates: [{ key: "kkk", tags: ["#kkk"], name: "Kkk" }],
    };
    const view = within(render(<PlanView plan={creating} brand={testBrand} filter="creates" {...noop} />).container);
    expect(view.getByRole("heading", { name: "Playlists to create" }).closest(".MuiPaper-outlined")).toBeTruthy();
  });

  it("explains a track held back by an excluded playlist and does not offer Ask again", () => {
    const heldPlan: Plan = {
      sourcePlaylistId: "source",
      creates: [],
      rows: [
        {
          key: "t-held",
          item: { id: "t-held", name: "Instrumental", kind: "track", artists: [{ id: "a", name: "Artist" }] },
          state: "skipped",
          skipReason: "excluded",
          tags: [],
          suggestions: [],
          destinations: [],
        },
      ],
    };
    const view = within(render(<PlanView plan={heldPlan} brand={testBrand} filter="skipped" {...noop} />).container);
    expect(view.getByText("This track stays where it is because it is already in a playlist with an excluded genre.")).toBeTruthy();
    expect(view.queryByRole("button", { name: "Choose genres" })).toBeNull();
  });

  it("lets a skipped track return to ask", () => {
    const asked: string[] = [];
    const skippedPlan: Plan = {
      ...plan,
      rows: [{
        key: "ep",
        item: { id: "ep", name: "Night bus conversation", kind: "episode", artists: [] },
        state: "skipped",
        skipReason: "episode",
        tags: [],
        suggestions: [],
        destinations: [],
      }],
    };
    const view = within(render(
      <PlanView
        plan={skippedPlan}
        brand={testBrand}
        filter="skipped"
        {...noop}
        onAskAgain={async (key) => {
          asked.push(key);
        }}
      />,
    ).container);
    fireEvent.click(view.getByRole("button", { name: "Choose genres" }));
    expect(asked).toEqual(["ep"]);
  });

  it("lets a created playlist be removed so its tracks can return to ask", () => {
    const removed: string[] = [];
    const creating = {
      ...plan,
      creates: [{ key: "kkk", tags: ["#kkk"], name: "Kkk" }],
    };
    const view = within(render(
      <PlanView
        plan={creating}
        brand={testBrand}
        filter="creates"
        {...noop}
        onRemoveCreate={async (key) => {
          removed.push(key);
        }}
      />,
    ).container);
    fireEvent.click(view.getByRole("button", { name: "Remove Kkk" }));
    expect(removed).toEqual(["kkk"]);
  });

  it("makes the creates-tab remove button wide and spaced from the name field", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.plan-remove\.MuiButton-root\s*\{[^}]*width:\s*100%/s);
    expect(css).toMatch(/\.plan-remove\.MuiButton-root\s*\{[^}]*margin-top:\s*16px/s);
    const creating = {
      ...plan,
      creates: [{ key: "kkk", tags: ["#kkk"], name: "Kkk" }],
    };
    const view = within(render(<PlanView plan={creating} brand={testBrand} filter="creates" {...noop} />).container);
    expect(view.getByRole("button", { name: "Remove Kkk" }).classList.contains("plan-remove")).toBe(true);
  });

  it("centers the empty-list message outside the plan card", async () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="skipped" {...noop} />).container);
    const empty = view.getByText("Nothing in this list.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    const figure = view.getByRole("img", { name: "An open empty record crate" });
    expect(figure.classList.contains("wait-figure")).toBe(true);
    expect(figure.closest(".empty-list")).toBeTruthy();
    expect(figure.querySelector("svg")).toBeTruthy();
    expect(figure.querySelectorAll("path").length).toBeGreaterThan(3);
    expect(empty.closest(".plan-card")).toBeNull();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.queryByRole("radio", { name: "This track only" })).toBeNull();
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.empty-list\s*\{[^}]*text-align:\s*center/s);
    expect(css).toMatch(/\.empty-list\s*\{[^}]*justify-items:\s*center/s);
    expect(css).toMatch(/\.wait-figure\s*\{[^}]*width:\s*min\(100%,\s*240px\)/s);
  });

  it("shows the empty view on every sort tab that has nothing in it", () => {
    for (const filter of ["ask", "ready", "skipped", "creates"] as const) {
      const emptyPlan: Plan = filter === "ready"
        ? { ...plan, rows: [] }
        : plan;
      const rendered = render(<PlanView plan={emptyPlan} brand={testBrand} filter={filter} {...noop} />);
      const view = within(rendered.container);
      expect(view.getByText("Nothing in this list.")).toBeTruthy();
      expect(view.getByRole("img", { name: "An open empty record crate" })).toBeTruthy();
      expect(rendered.container.querySelector(".plan-card")).toBeNull();
      expect(view.queryByRole("heading", { name: "Playlists to create" })).toBeNull();
      cleanup();
    }
  });

  it("dims and disables the plan while an update is running", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} busy />).container);
    expect(view.getByRole("button", { name: "Save choice" }).closest(".is-blocked")).toBeTruthy();
    expect((view.getByRole("button", { name: "Save choice" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("puts the filter count on the first row and the tab name under it", async () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    const tab = view.getByRole("button", { name: "Ready 1" });
    const copy = tab.querySelector(".choice-copy");
    expect(copy?.querySelector(".choice-label")?.textContent).toBe("Ready");
    expect(copy?.querySelector(".choice-count")?.textContent).toBe("1");
    expect([...(copy?.children ?? [])].map((node) => node.className)).toEqual(["choice-count", "choice-label"]);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.choice-copy\s*\{[^}]*flex-direction:\s*column/s);
    expect(css).toMatch(/\.choice-bar \.MuiToggleButton-root\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.choice-bar \.MuiToggleButton-root\s*\{[^}]*padding:\s*12px 4px/s);
    expect(css).toMatch(/\.choice-bar\.is-tools \.MuiToggleButton-root\s*\{[^}]*padding:\s*12px 4px/s);
    expect(css).not.toMatch(/\.choice-bar[^{]*\{[^}]*padding:\s*12px (?:16|8)px/s);
  });

  it("draws one page of plan cards at a time", () => {
    const many: Plan = {
      ...plan,
      rows: Array.from({ length: PLAN_PAGE_SIZE + 1 }, (_, index) => ({
        key: `t${index}`,
        item: {
          id: `t${index}`,
          name: `Song ${index}`,
          kind: "track" as const,
          artists: [{ id: `a${index}`, name: `Artist ${index}` }],
        },
        state: "ready" as const,
        tags: ["#post_punk"],
        suggestions: [],
        destinations: [{ kind: "existing" as const, playlistId: "dest", name: "Dest", alreadyPresent: false }],
      })),
    };
    const view = within(render(<PlanView plan={many} brand={testBrand} filter="ready" {...noop} />).container);
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(PLAN_PAGE_SIZE);
    expect(view.getByRole("heading", { name: "Artist 0" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: `Artist ${PLAN_PAGE_SIZE}` })).toBeNull();
    expect(view.getByRole("navigation", { name: "Plan pages" })).toBeTruthy();
    expect(view.getByText("1 of 2")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Next" }));
    expect(view.getAllByRole("heading", { level: 3 })).toHaveLength(1);
    expect(view.getByRole("heading", { name: `Artist ${PLAN_PAGE_SIZE}` })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Artist 0" })).toBeNull();
    expect(view.getByText("2 of 2")).toBeTruthy();
  });

  it("hides the plan pager when every card fits on one page", () => {
    const view = within(render(<PlanView plan={plan} brand={testBrand} filter="ready" {...noop} />).container);
    expect(view.queryByRole("navigation", { name: "Plan pages" })).toBeNull();
  });
});

describe("PlanView genre credits", () => {
  it("does not show a genre-source credit on the sort plan", () => {
    const view = within(
      render(
        <PlanView
          plan={plan}
          brand={testBrand}
          filter="ready"
          {...noop}
        />,
      ).container,
    );
    expect(view.queryByRole("link", { name: "Data provided by Example" })).toBeNull();
    expect(view.queryByText(/Data provided/)).toBeNull();
  });
});

describe("PlanView choice scope", () => {
  const album: Plan = {
    ...plan,
    rows: ["t1", "t2", "t3"].map((id) => ({
      key: id,
      item: { id, name: id, kind: "track" as const, artists: [{ id: "a", name: "Artist" }] },
      state: "ask" as const,
      tags: [],
      suggestions: ["#post_punk"],
      destinations: [],
    })),
  };

  it("saves for the whole album by default, and for one track after the switch", async () => {
    const saved: Array<[string, string]> = [];
    const view = within(
      render(
        <PlanView
          plan={album}
          brand={testBrand}
          filter="ask"
          {...noop}
          onSaveRow={async (rowKey, _tags, scope) => void saved.push([rowKey, scope])}
        />,
      ).container,
    );
    expect((view.getByRole("radio", { name: "All tracks by the same artist" }) as HTMLInputElement).checked).toBe(true);
    // Choosing by artist, the album is one card titled with the artist. The track names stay hidden.
    expect(view.getAllByRole("heading", { name: "Artist" })).toHaveLength(1);
    expect(view.queryByRole("heading", { name: "t1" })).toBeNull();
    expect(view.queryByText("t1")).toBeNull();
    expect(view.getByRole("button", { name: "#post_punk" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(view.getByRole("button", { name: "Save for all 3 tracks" }));
    expect(view.getByRole("heading", { name: "Artist" }).closest(".track-slot")?.className).toContain("is-leaving");
    await waitFor(() => expect(saved).toEqual([["t1", "artist"]]));
    fireEvent.click(view.getByRole("radio", { name: "This track only" }));
    expect(view.getAllByRole("button", { name: "Save choice" })).toHaveLength(3);
    // Track by track, the card is as it was: the track name, with the artist under it.
    expect(view.getByRole("heading", { name: "t1" })).toBeTruthy();
    expect(view.getAllByText("Artist")).toHaveLength(3);
    expect(view.queryByRole("heading", { name: "Artist" })).toBeNull();
    fireEvent.click(view.getAllByRole("button", { name: "Save choice" })[1]!);
    await waitFor(() =>
      expect(saved).toEqual([
        ["t1", "artist"],
        ["t2", "track"],
      ]),
    );
  });

  it("checks only the first suggestion on an ask, even when several playlist and genre tags are offered", () => {
    const asking: Plan = {
      ...plan,
      rows: [
        {
          key: "t1",
          item: { id: "t1", name: "Song", kind: "track", artists: [{ id: "a", name: "Artist" }] },
          state: "ask",
          tags: [],
          suggestions: ["#punk_rock", "#indie", "#post_punk"],
          destinations: [],
        },
      ],
    };
    const view = within(render(<PlanView plan={asking} brand={testBrand} filter="ask" {...noop} />).container);
    expect(view.getByRole("button", { name: "#punk_rock" }).getAttribute("aria-pressed")).toBe("true");
    expect(view.getByRole("button", { name: "#indie" }).getAttribute("aria-pressed")).toBe("false");
    expect(view.getByRole("button", { name: "#post_punk" }).getAttribute("aria-pressed")).toBe("false");
    expect(view.getByRole("button", { name: "Save choice" })).toBeTruthy();
  });

  it("checks every saved tag carried onto an ask, and leaves the row unsaved", () => {
    const asking: Plan = {
      ...plan,
      rows: [
        {
          key: "ab",
          item: {
            id: "ab",
            name: "Song",
            kind: "track",
            artists: [
              { id: "a", name: "Artist" },
              { id: "b", name: "Guest" },
            ],
          },
          state: "ask",
          tags: [],
          suggestions: ["#punk"],
          preselected: ["#metal", "#rock"],
          destinations: [],
        },
      ],
    };
    const view = within(render(<PlanView plan={asking} brand={testBrand} filter="ask" {...noop} />).container);
    expect(view.getByRole("button", { name: "#metal" }).getAttribute("aria-pressed")).toBe("true");
    expect(view.getByRole("button", { name: "#rock" }).getAttribute("aria-pressed")).toBe("true");
    expect(view.getByRole("button", { name: "#punk" }).getAttribute("aria-pressed")).toBe("false");
    expect(view.getByRole("button", { name: "Save choice" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Artist" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Artist, Guest" })).toBeNull();
  });

  it("replaces the checked suggestion when saved tags are carried onto an open ask", () => {
    const row = {
      key: "ab",
      item: {
        id: "ab",
        name: "Song",
        kind: "track" as const,
        artists: [
          { id: "a", name: "Artist" },
          { id: "b", name: "Guest" },
        ],
      },
      state: "ask" as const,
      tags: [] as string[],
      suggestions: ["#punk"],
      destinations: [],
    };
    const rendered = render(<PlanView plan={{ ...plan, rows: [row] }} brand={testBrand} filter="ask" {...noop} />);
    const view = within(rendered.container);
    expect(view.getByRole("button", { name: "#punk" }).getAttribute("aria-pressed")).toBe("true");
    rendered.rerender(
      <PlanView plan={{ ...plan, rows: [{ ...row, preselected: ["#metal"] }] }} brand={testBrand} filter="ask" {...noop} />,
    );
    expect(view.getByRole("button", { name: "#metal" }).getAttribute("aria-pressed")).toBe("true");
    expect(view.getByRole("button", { name: "#punk" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("offers the switch only while choosing tags", () => {
    const skipped = within(render(<PlanView plan={album} brand={testBrand} filter="skipped" {...noop} />).container);
    expect(skipped.queryByRole("radio", { name: "This track only" })).toBeNull();
  });
});

describe("PlanView credit", () => {
  it("links each track and each existing destination back to the library", () => {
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
    expect(view.getByRole("link", { name: /Open Example Library/ }).getAttribute("href")).toBe(
      "https://library.example/artist/a",
    );
    const destination = view.getAllByRole("link").find((link) => link.getAttribute("href")?.endsWith("/playlist/dest"));
    expect(destination?.textContent).toContain("Dest");
  });
});
