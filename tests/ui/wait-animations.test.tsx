import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import { createWaitSvg, drawWaitFigure } from "../../src/ui/waitFigures";
import type { AppController } from "../../src/app/controller";
import type { Plan } from "../../src/plan/build";
import type { CompareReview, MoveReview } from "../../src/compare/find";

const plan: Plan = {
  sourcePlaylistId: "p",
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

const review: CompareReview = {
  groups: [
    {
      artistId: "a",
      artistName: "Mara Vale",
      sides: [
        { playlistId: "one", playlistName: "Night Drive", tracks: [{ id: "t1", name: "Song" }] },
        { playlistId: "two", playlistName: "Darkwave", tracks: [{ id: "t2", name: "Song" }] },
      ],
    },
  ],
  choices: { a: "one" },
};

const controller = {
  setup: {
    label: "Example Library",
    fields: [{ id: "id", label: "Example id" }],
    details: [],
    getValue: () => "client",
    setValue: () => {},
    isConfigured: () => true,
  },
  genreSetups: [] as AppController["genreSetups"],
  tagPlace: "notes",
  brand: testBrand,
  quotaBlockedAt: () => null as number | null,
  quotaRetryAt: () => null,
  async checkQuota() {},
  async getAccount() {
    return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
  },
  async connect() {},
  async disconnect() {},
  async listPlaylists() {
    return [{ id: "p", name: "Test Sorter", description: "", trackCount: 1, canAddTracks: true }];
  },
  async exportMemory() {
    return { version: 1 as const, artistTags: [], groupTags: [], trackTags: [], artistSources: [] };
  },
  async reloadGenres() {
    return { artists: 0, lookupFailed: 0 };
  },
  async importMemory() {},
  async saveArtistGenres() {},
  async addArtist() {
    return true;
  },
  async removeArtist() {},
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
  async askAgain() {
    throw new Error("unused");
  },
  async removeCreate() {
    throw new Error("unused");
  },
  async confirm() {
    throw new Error("unused");
  },
  async retry() {
    throw new Error("unused");
  },
  async loadCompare() {
    return null;
  },
  async discardCompare() {},
  async compare() {
    throw new Error("unused");
  },
  chooseArtist() {
    throw new Error("unused");
  },
  createComparePlaylist() {
    throw new Error("unused");
  },
  updateComparePlaylist() {
    throw new Error("unused");
  },
  removeComparePlaylist() {
    throw new Error("unused");
  },
  async confirmCompare() {
    throw new Error("unused");
  },
  async retryCompare() {
    throw new Error("unused");
  },
  lastCompareResult: () => null,
  async loadMove() {
    return null;
  },
  async discardMove() {},
  async move() {
    throw new Error("unused");
  },
  chooseMoveArtist() {
    throw new Error("unused");
  },
  createMovePlaylist() {
    throw new Error("unused");
  },
  updateMovePlaylist() {
    throw new Error("unused");
  },
  removeMovePlaylist() {
    throw new Error("unused");
  },
  async confirmMove() {
    throw new Error("unused");
  },
  async retryMove() {
    throw new Error("unused");
  },
  lastMoveResult: () => null,
  stop() {},
  resume() {},
  isStopped: () => false,
  rememberAccount() {},
  savedAccount: () => null,
  lastResult: () => null,
  lightLoads: () => false,
  setLightLoads() {},
  needsQuotaCheck: () => true,
  async clearSavedData() {},
} satisfies AppController;

describe("waiting animations", () => {
  it("shows the still turntable while the saved sign-in is checked", async () => {
    const view = within(
      render(
        <App
          controller={{
            ...controller,
            getAccount: () => new Promise(() => undefined),
          }}
          storageAvailable
        />,
      ).container,
    );
    const figure = await view.findByRole("img", { name: "A record moves off the turntable, waits, then is put back" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByText("Checking your sign-in.")).toBeNull();
    expect(view.queryByRole("progressbar")).toBeNull();
    expect(view.queryByRole("button", { name: "Connect Example Library" })).toBeNull();
  });

  it("shows records dropping into a crate while playlists are reloaded", async () => {
    let loads = 0;
    const reloading = {
      ...controller,
      async listPlaylists() {
        loads += 1;
        if (loads === 1) {
          return [{ id: "p", name: "Test Sorter", description: "", trackCount: 1, canAddTracks: true }];
        }
        return new Promise<never>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={reloading} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Reload playlists" }));
    const figure = await view.findByRole("img", { name: "Records drop into a crate while playlists are reloaded" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByRole("option", { name: /Test Sorter/ })).toBeNull();
  });

  it("shows genre marks on crate records while saved genres are reloaded", async () => {
    const reloading = {
      ...controller,
      async reloadGenres() {
        return new Promise<{ artists: number; lookupFailed: number }>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={reloading} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Reload genres" }));
    const figure = await view.findByRole("img", { name: "Genre marks appear on records while artist genres are looked up" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByRole("option", { name: /Test Sorter/ })).toBeNull();
  });

  it("shows the turning record on the welcome screen", async () => {
    const view = within(
      render(
        <App
          controller={{
            ...controller,
            async getAccount() {
              return null;
            },
          }}
          storageAvailable
        />,
      ).container,
    );
    const figure = await view.findByRole("img", { name: "A vinyl record turning on a turntable" });
    expect(figure.closest(".wait-stage")).toBeNull();
    expect(view.getByRole("button", { name: "Connect Example Library" })).toBeTruthy();
  });

  it("shows the crate while playlists are prepared for sorting", async () => {
    const scanning = {
      ...controller,
      async scan(_sourceId: string, onProgress?: (message: string) => void) {
        onProgress?.("Reading playlists, 1 of 2: Test Sorter.");
        return new Promise<Plan>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={scanning} storageAvailable />).container);
    fireEvent.click(await view.findByRole("option", { name: /Test Sorter/ }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }));
    const figure = await view.findByRole("img", { name: "Records lift from a crate while playlists are read" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByText("Nothing is written yet.")).toBeNull();
    expect(view.queryByRole("img", { name: "A vinyl record turning on a turntable" })).toBeNull();
  });

  it("shows records filing into crates while the sorting plan is saved", async () => {
    const saving = {
      ...controller,
      async loadDraft() {
        return plan;
      },
      async confirm() {
        return new Promise<never>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={saving} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Resume sort" }));
    fireEvent.click(view.getByRole("button", { name: "Update 1 playlist" }));
    const figure = await view.findByRole("img", { name: "Records leave the same crate and file into playlist crates" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(figure.classList.contains("is-wide")).toBe(false);
    expect(view.queryByRole("heading", { name: "Artist" })).toBeNull();
  });

  it("shows album tiles while playlists are prepared for comparing", async () => {
    const comparing = {
      ...controller,
      async compare() {
        return new Promise<CompareReview>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={comparing} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Compare" }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Compare" }));
    const figure = await view.findByRole("img", { name: "Album tiles sit scattered around playlist stacks while playlists are checked" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByText("Nothing is written yet.")).toBeNull();
  });

  it("shows album tiles settling onto stacks while the comparing plan is saved", async () => {
    const saving = {
      ...controller,
      async loadCompare() {
        return review;
      },
      async confirmCompare() {
        return new Promise<never>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={saving} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Compare" }));
    fireEvent.click(view.getByRole("button", { name: "Resume compare" }));
    fireEvent.click(view.getByRole("button", { name: "Update 1 artist" }));
    const figure = await view.findByRole("img", { name: "The same album tiles settle onto the chosen playlist stacks" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByRole("heading", { name: "Mara Vale" })).toBeNull();
  });

  it("shows a waiting figure while playlists are prepared for moving", async () => {
    const moving = {
      ...controller,
      async move() {
        return new Promise<MoveReview>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={moving} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Move" }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Move" }));
    const figure = await view.findByRole("img", { name: "Loose records gather into one stack while artists are collected" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
  });

  it("shows a waiting figure while the moving plan is saved", async () => {
    const review: MoveReview = {
      groups: [
        {
          artistId: "a",
          artistName: "Mara Vale",
          sides: [{ playlistId: "one", playlistName: "Night Drive", tracks: [{ id: "t1", name: "Song" }], tags: ["#darkwave"] }],
        },
      ],
      choices: { a: "one" },
      destinations: [{ playlistId: "one", playlistName: "Night Drive", tags: ["#darkwave"] }],
    };
    const saving = {
      ...controller,
      async loadMove() {
        return review;
      },
      async confirmMove() {
        return new Promise<never>(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={saving} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Move" }));
    fireEvent.click(view.getByRole("button", { name: "Resume move" }));
    fireEvent.click(view.getByRole("button", { name: "Update 1 artist" }));
    const figure = await view.findByRole("img", { name: "Records leave the top of the stack and form separate piles while artists change playlists" });
    expect(figure.closest(".wait-stage")).toBeTruthy();
    expect(figure.closest(".motion-screen")).toBeNull();
    expect(view.queryByRole("heading", { name: "Mara Vale" })).toBeNull();
  });

  it("centers the sort and compare waiting figures on the app screen", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.wait-stage\s*\{[^}]*place-items:\s*center/s);
    expect(css).toMatch(/\.wait-stage\s*\{[^}]*position:\s*fixed/s);
    expect(css).toMatch(/\.wait-stage\s*\{[^}]*inset:\s*0/s);
  });

  it("gives every waiting figure the same width", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.wait-figure\s*\{[^}]*width:\s*min\(100%,\s*240px\)/s);
    expect(css).not.toMatch(/\.wait-figure\.is-wide/);
  });

  function pathCount(kind: "move-prep" | "move-save" | "compare-prep" | "compare-save", t: number) {
    const host = document.createElement("div");
    const svg = createWaitSvg(host);
    drawWaitFigure(svg, kind, t);
    return svg.querySelectorAll("path").length;
  }

  function pathYs(kind: "move-save", t: number) {
    const host = document.createElement("div");
    const svg = createWaitSvg(host);
    drawWaitFigure(svg, kind, t);
    const ys: number[] = [];
    svg.querySelectorAll("path").forEach((path) => {
      const nums = (path.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g) ?? [];
      for (let i = 1; i < nums.length; i += 2) ys.push(Number(nums[i]));
    });
    return ys;
  }

  it("gathers loose records into one stack while artists are collected", () => {
    expect(pathCount("move-prep", 0)).toBe(32);
    expect(pathCount("move-prep", 4.4)).toBe(18);
    expect(pathCount("move-prep", 0)).not.toBe(pathCount("compare-prep", 0));
  });

  it("splits the stack from the top into separate piles while artists change playlists", () => {
    expect(pathCount("move-save", 0)).toBe(18);
    expect(pathCount("move-save", 4.4)).toBe(22);
    expect(pathCount("move-save", 0)).not.toBe(pathCount("compare-save", 0));
    const start = pathYs("move-save", 0);
    const early = pathYs("move-save", 0.44);
    expect(Math.min(...early)).toBeLessThan(Math.min(...start));
    expect(Math.max(...early)).toBeCloseTo(Math.max(...start), 1);
  });

  it("replaces crate sleeves one by one on the update figure", () => {
    const host = document.createElement("div");
    const svg = createWaitSvg(host);
    drawWaitFigure(svg, "update", 0);
    const start = svg.innerHTML;
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(20);
    expect(svg.querySelectorAll("path.hi").length).toBe(0);
    drawWaitFigure(svg, "update", 0.4);
    expect(svg.innerHTML).not.toBe(start);
    drawWaitFigure(svg, "update", 1.3);
    expect(svg.querySelectorAll("path.hi").length).toBeGreaterThan(0);
  });
});
