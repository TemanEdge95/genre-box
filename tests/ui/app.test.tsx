import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";
import { SavedCopyIncompleteError } from "../../src/app/saved-library";
import { LibraryQuotaError } from "../../src/library/types";

const controller = {
  setup: {
    label: "Example Library",
    fields: [{ id: "id", label: "Example id" }],
    details: [{ label: "Example detail", value: "example-value" }],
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
    return null;
  },
  async connect() {},
  async disconnect() {},
  async listPlaylists() {
    return [];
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

describe("App", () => {
  it("anchors the top bar to the top of the app", async () => {
    const { container } = render(<App controller={controller} storageAvailable />);
    await screen.findByRole("button", { name: "Connect Example Library" });
    const bar = container.querySelector(".MuiAppBar-root");
    expect(bar?.classList.contains("MuiAppBar-positionFixed")).toBe(true);
    expect(container.querySelector(".app-bar-space")).toBeTruthy();
  });

  it("names the library from the controller", async () => {
    render(<App controller={controller} storageAvailable />);
    const connect = await screen.findByRole("button", { name: "Connect Example Library" });
    expect(connect.querySelector("svg")).toBeTruthy();
    expect(connect.closest("nav")).toBeTruthy();
    expect(connect.closest(".hero")).toBeNull();
    expect(connect.closest(".MuiCard-root")).toBeNull();
  });

  it("shows why Connect did not open the library sign-in", async () => {
    const view = within(render(<App controller={{ ...controller, connect: async () => { throw new Error("Sign-in could not start."); } }} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Connect Example Library" }));
    expect((await view.findByRole("alert")).textContent).toContain("Sign-in could not start.");
  });

  describe("the sign-in check at start", () => {
    function held() {
      let finish: (account: Awaited<ReturnType<AppController["getAccount"]>>) => void = () => {};
      const answer = new Promise<Awaited<ReturnType<AppController["getAccount"]>>>((resolve) => {
        finish = resolve;
      });
      return { answer, finish: (account: Awaited<ReturnType<AppController["getAccount"]>>) => finish(account) };
    }

    it("shows the sign-in wait figure instead of the connect button while the saved sign-in is tried, then asks to connect when it fails", async () => {
      const pending = held();
      const view = within(
        render(<App controller={{ ...controller, getAccount: () => pending.answer }} storageAvailable />).container,
      );
      expect(view.getByRole("img", { name: "A record moves off the turntable, waits, then is put back" })).toBeTruthy();
      expect(view.queryByText("Checking your sign-in.")).toBeNull();
      expect(view.queryByRole("progressbar")).toBeNull();
      expect(view.queryByRole("button", { name: "Connect Example Library" })).toBeNull();
      pending.finish(null);
      expect(await view.findByRole("button", { name: "Connect Example Library" })).toBeTruthy();
      expect(view.queryByRole("img", { name: "A record moves off the turntable, waits, then is put back" })).toBeNull();
    });

    it("goes straight to the playlists when the saved sign-in works, without showing the connect button", async () => {
      const pending = held();
      const view = within(
        render(
          <App
            controller={{
              ...controller,
              getAccount: () => pending.answer,
              async listPlaylists() {
                return [{ id: "a", name: "Post Punk", description: "", trackCount: 3, canAddTracks: true }];
              },
            }}
            storageAvailable
          />,
        ).container,
      );
      pending.finish({ providerId: "library", providerLabel: "Example Library", userLabel: "Ada" });
      expect(await view.findByRole("option", { name: /Post Punk/ })).toBeTruthy();
      expect(view.queryByRole("button", { name: "Connect Example Library" })).toBeNull();
      expect(view.queryByRole("img", { name: "A record moves off the turntable, waits, then is put back" })).toBeNull();
    });

    it("keeps the saved sign-in when the library cannot be reached", async () => {
      const view = within(
        render(
          <App
            controller={{
              ...controller,
              savedAccount: () => ({ providerId: "library", providerLabel: "Example Library", userLabel: "Ada" }),
              async getAccount() {
                throw new Error("The library could not be reached.");
              },
              async listPlaylists() {
                return [{ id: "a", name: "Post Punk", description: "", trackCount: 3, canAddTracks: true }];
              },
            }}
            storageAvailable
          />,
        ).container,
      );
      expect(await view.findByRole("option", { name: /Post Punk/ })).toBeTruthy();
      expect(view.queryByRole("button", { name: "Connect Example Library" })).toBeNull();
      expect(view.getByRole("alert").textContent).toContain("The library could not be reached.");
    });

    it("offers Connect instead when the library is not set up", async () => {
      const view = within(
        render(
          <App controller={{ ...controller, setup: { ...controller.setup, isConfigured: () => false } }} storageAvailable />,
        ).container,
      );
      expect(await view.findByRole("button", { name: "Connect Example Library" })).toBeTruthy();
      expect(view.queryByRole("heading", { name: "Settings" })).toBeNull();
    });
  });

  it("draws the settings the library describes and saves them back through the library", async () => {
    const saved: Array<[string, string]> = [];
    let current = "client";
    const described = {
      ...controller,
      setup: {
        ...controller.setup,
        getValue: () => current,
        setValue: (id: string, value: string) => {
          current = value;
          saved.push([id, value]);
        },
      },
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const view = within(render(<App controller={described} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const field = await view.findByLabelText("Example id");
    expect(view.getByRole("heading", { name: "Account" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "API" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Memory" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Import memory" })).toBeTruthy();
    const actions = view.getByRole("navigation", { name: "Settings actions" });
    expect(actions.contains(view.getByRole("button", { name: "Save" }))).toBe(true);
    expect(view.getByRole("heading", { name: "Memory" }).closest(".MuiCard-root")?.contains(view.getByRole("button", { name: "Save" }))).toBe(false);
    expect(view.queryByRole("button", { name: "Back" })).toBeNull();
    expect(view.getByText("Example detail: example-value")).toBeTruthy();
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: "abc" } });
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(saved).toEqual([["id", "abc"]]);
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("lists the setup of each genre source after the library and saves it too", async () => {
    const saved: Array<[string, string]> = [];
    const described = {
      ...controller,
      genreSetups: [
        {
          label: "Extra Source",
          fields: [{ id: "key", label: "Extra key" }],
          details: [],
          getValue: () => "old",
          setValue: (id: string, value: string) => void saved.push([id, value]),
          isConfigured: () => true,
        },
      ],
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const view = within(render(<App controller={described} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const key = await view.findByLabelText("Extra key");
    expect((key as HTMLInputElement).value).toBe("old");
    expect(view.getByText("Extra Source")).toBeTruthy();
    fireEvent.change(key, { target: { value: "new" } });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(saved).toEqual([["key", "new"]]);
  });

  it("asks before leaving Settings with unsaved API changes", async () => {
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const values = { id: "client" };
    const signedIn = {
      ...controller,
      setup: {
        ...controller.setup,
        getValue: (id: string) => values[id as "id"] ?? "",
        setValue: (id: string, value: string) => {
          values[id as "id"] = value;
        },
      },
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    fireEvent.click(bar.getByRole("button", { name: "Main page" }));
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    await expect.poll(() => (history.state as { genreBox?: { screen?: string } } | null)?.genreBox?.screen).toBe("playlists");
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    await expect.poll(() => (history.state as { genreBox?: { screen?: string } } | null)?.genreBox?.screen).toBe("settings");
    fireEvent.change(view.getByLabelText("Example id"), { target: { value: "next-client" } });
    fireEvent.click(bar.getByRole("button", { name: "Main page" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("Leave Settings without saving your changes?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Stay" }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(view.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect((view.getByLabelText("Example id") as HTMLInputElement).value).toBe("next-client");

    fireEvent.click(bar.getByRole("button", { name: "Main page" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Leave" }));
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    expect(values.id).toBe("client");
  });

  it("asks before the system leaves Settings with unsaved API changes", async () => {
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    fireEvent.change(view.getByLabelText("Example id"), { target: { value: "next-client" } });
    history.back();
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Leave Settings without saving your changes?");
    expect(screen.getByRole("heading", { name: "Settings", hidden: true })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Stay" }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(view.getByRole("heading", { name: "Settings" })).toBeTruthy();
    history.back();
    if (!screen.queryByRole("dialog")) {
      await expect.poll(() => (history.state as { genreBox?: { screen?: string } } | null)?.genreBox?.screen).toBe("settings");
      history.back();
    }
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Leave" }));
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
  });

  it("places How it works between the main tabs and the card that holds the button", async () => {
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    const source = view.getByRole("heading", { name: "Source playlist" }).closest(".MuiCard-root");
    const sortHelp = view.getByRole("heading", { name: "How it works" }).closest(".MuiCard-root");
    const tools = view.getByRole("group", { name: "Tools" });
    expect(source).toBeTruthy();
    expect(sortHelp).toBeTruthy();
    expect(tools.compareDocumentPosition(sortHelp as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((sortHelp as Node).compareDocumentPosition(source as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(within(tools).getByRole("button", { name: "Compare" }));
    expect(view.getByRole("heading", { name: "Compare playlists" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    const compare = view.getByRole("heading", { name: "Compare playlists" }).closest(".MuiCard-root");
    const compareHelp = view.getByRole("heading", { name: "How it works" }).closest(".MuiCard-root");
    expect(compare).toBeTruthy();
    expect(compareHelp).toBeTruthy();
    expect(tools.compareDocumentPosition(compareHelp as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((compareHelp as Node).compareDocumentPosition(compare as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.screen-stack\s*\{[^}]*gap:\s*16px/s);
  });

  it("tells the help text where tags live from the library", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "How it works" }));
    expect(view.getAllByRole("listitem").some((item) => item.textContent?.includes("notes"))).toBe(true);
  });

  it("shows the current stage while scanning", async () => {
    const scanning = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Test Sorter", description: "", trackCount: 1, canAddTracks: true }];
      },
      async scan(_sourceId: string, onProgress?: (message: string) => void) {
        onProgress?.("Reading playlists, 1 of 2: Test Sorter.");
        return new Promise(() => undefined);
      },
    } satisfies AppController;
    const view = within(render(<App controller={scanning} storageAvailable />).container);
    fireEvent.click(await view.findByRole("option", { name: /Test Sorter/ }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }));
    expect(await view.findByText("Reading playlists, 1 of 2: Test Sorter.")).toBeTruthy();
    expect(view.queryByText("Nothing is written yet.")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Stop" }));
    expect(view.getByRole("alert").textContent).toBe("Stopped.");
    expect(view.getByRole("listbox")).toBeTruthy();
  });

  it("swaps Settings for Main page while settings are open and puts the help button on the playlist page", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    expect(bar.queryByRole("button", { name: "How it works" })).toBeNull();
    const heading = view.getByRole("heading", { name: "Source playlist" }).closest(".source-heading");
    expect(heading?.textContent).toContain("How it works");
    const actions = view.getByRole("navigation", { name: "Playlist actions" });
    expect(actions.textContent).toContain("Sort");
    expect(within(actions).getByRole("button", { name: "Sort" }).querySelector("[data-symbol='sort']")).toBeTruthy();
    expect(actions.closest(".motion-screen")).toBeNull();
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    expect(bar.queryByRole("button", { name: "Settings" })).toBeNull();
    fireEvent.click(bar.getByRole("button", { name: "Main page" }));
    expect(view.getByText("Source playlist")).toBeTruthy();
    expect(bar.getByRole("button", { name: "Settings" })).toBeTruthy();
    expect(bar.queryByRole("button", { name: "Disconnect" })).toBeNull();
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    expect(view.getAllByText("Example Library: Ada")).toHaveLength(2);
    expect(view.getByRole("button", { name: "Disconnect" })).toBeTruthy();
  });

  it("filters the playlist list as you type and marks the chosen one", async () => {
    const many = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [
          { id: "a", name: "Post Punk", description: "", trackCount: 3, canAddTracks: true },
          { id: "b", name: "Jazz Standards", description: "", trackCount: 5, canAddTracks: true },
        ];
      },
    } satisfies AppController;
    const view = within(render(<App controller={many} storageAvailable />).container);
    expect((await view.findAllByRole("option")).length).toBe(2);
    fireEvent.change(view.getByLabelText("Search playlists"), { target: { value: "jazz" } });
    const options = view.getAllByRole("option");
    expect(options.length).toBe(1);
    expect(view.getByText("1 of 2 playlists")).toBeTruthy();
    fireEvent.click(options[0] as HTMLElement);
    expect(view.getByRole("option", { name: /Jazz Standards/ }).getAttribute("aria-selected")).toBe("true");
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("credits the library and links the chosen playlist back to it", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "a", name: "Post Punk", description: "", trackCount: 3, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    expect(bar.getByRole("img", { name: "Example Library" })).toBeTruthy();
    const link = await view.findByRole("link", { name: /Open Example Library/ });
    expect(link.getAttribute("href")).toBe("https://library.example/playlist/a");
    expect(link.getAttribute("rel")).toContain("noopener");
    fireEvent.click(await view.findByRole("option", { name: /Post Punk/ }));
    expect(view.getByRole("option", { name: /Post Punk/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("does not resume a stopped library load", async () => {
    let listed = false;
    const held = {
      ...controller,
      isStopped: () => true,
      savedAccount: () => ({ providerId: "library", providerLabel: "Example Library", userLabel: "Ada" }),
      async getAccount() {
        throw new Error("should not ask the library");
      },
      async listPlaylists() {
        listed = true;
        return [];
      },
    } satisfies AppController;
    const view = within(render(<App controller={held} storageAvailable />).container);
    expect(view.getByRole("alert").textContent).toBe("Stopped.");
    expect(view.getByText("Example Library: Ada")).toBeTruthy();
    expect(listed).toBe(false);
    expect(view.getByRole("button", { name: "Load playlists" })).toBeTruthy();
  });

  it("opens saved playlists without the extra quota check when light loads are on", async () => {
    let checked = false;
    const light = {
      ...controller,
      lightLoads: () => true,
      needsQuotaCheck: () => false,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Test Sorter", description: "", trackCount: 1, canAddTracks: true }];
      },
      async checkQuota() {
        checked = true;
      },
    } satisfies AppController;
    const view = within(render(<App controller={light} storageAvailable />).container);
    expect(await view.findByRole("option", { name: /Test Sorter/ })).toBeTruthy();
    expect(checked).toBe(false);
  });

  it("says when to come back if the quota is used up, and still shows saved playlists", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      quotaRetryAt: () => ({ at: Date.now() + 24 * 60 * 60 * 1000, exact: false as const }),
      async checkQuota() {
        throw new LibraryQuotaError();
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    expect((await view.findByRole("alert")).textContent).toContain("come back after");
    expect(view.getByRole("option", { name: /Kept/ })).toBeTruthy();
    expect((view.getByLabelText("Search playlists") as HTMLInputElement).disabled).toBe(false);
    fireEvent.click(view.getByRole("option", { name: /Kept/ }));
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }) as HTMLButtonElement).disabled).toBe(false);
    expect((view.getByRole("button", { name: "How it works" }) as HTMLButtonElement).disabled).toBe(false);
    expect((view.getByRole("button", { name: "Reload playlists" }) as HTMLButtonElement).disabled).toBe(true);
    expect((view.getByRole("button", { name: "Reload genres" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(view.getByRole("group", { name: "Tools" })).getByRole("button", { name: "Compare" }));
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Compare" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(within(view.getByRole("group", { name: "Tools" })).getByRole("button", { name: "Move" }));
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Move" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(within(view.getByRole("group", { name: "Tools" })).getByRole("button", { name: "Data" }));
    expect((view.getByLabelText("Genre name") as HTMLInputElement).disabled).toBe(false);
    expect((view.getByRole("button", { name: "Add", exact: true }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("says the saved copy is incomplete when a quota-time scan cannot read it", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      quotaRetryAt: () => ({ at: Date.now() + 24 * 60 * 60 * 1000, exact: false as const }),
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async scan() {
        throw new SavedCopyIncompleteError();
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(await view.findByRole("option", { name: /Kept/ }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }));
    expect((await view.findByRole("alert")).textContent).toContain("saved copy of the playlists is incomplete");
  });

  it("shows the return time when a scan hits the quota", async () => {
    let reached = false;
    const when = Date.now() + 24 * 60 * 60 * 1000;
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      quotaRetryAt: () => (reached ? { at: when, exact: false as const } : null),
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async scan() {
        reached = true;
        throw new LibraryQuotaError();
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(await view.findByRole("option", { name: /Kept/ }));
    fireEvent.click(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }));
    expect((await view.findByRole("alert")).textContent).toContain("come back after");
    fireEvent.click(view.getByRole("option", { name: /Kept/ }));
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Sort" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps Sort and Compare on the chooser and swaps the main button", async () => {
    localStorage.removeItem("genre-box.compare-excluded-tags");
    localStorage.removeItem("genre-box.excluded-tags");
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const tools = within(await view.findByRole("group", { name: "Tools" }));
    expect(tools.getByRole("button", { name: "Sort" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    expect(view.getByText("Genres excluded in Data are left out of suggestions, saved choices, and the playlists tracks go to.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" }), { timeout: 3000 }).toBeNull();
    fireEvent.click(tools.getByRole("button", { name: "Compare" }));
    expect(view.queryByRole("heading", { name: "Source playlist" })).toBeNull();
    expect(view.getByRole("heading", { name: "Compare playlists" })).toBeTruthy();
    expect(view.queryByLabelText("Genre name")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    expect(view.getByText("Compare checks the playlists with genres that you can edit. Playlists with no genres, and playlists that use a genre excluded in Data, are left out.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByRole("heading", { name: "Compare playlists" })).toBeTruthy();
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" }), { timeout: 3000 }).toBeNull();
    await expect.poll(() => (history.state as { genreBox?: { help?: boolean } } | null)?.genreBox?.help ?? false).toBe(false);
    expect(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Compare" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Reload playlists" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Reload genres" })).toBeTruthy();
    expect(tools.queryByRole("button", { name: "Excluded" })).toBeNull();
    fireEvent.click(tools.getByRole("button", { name: "Move" }));
    expect(view.getByRole("heading", { name: "Move an artist" })).toBeTruthy();
    expect(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Move" })).toBeTruthy();
    expect(view.getByRole("radio", { name: "All playlists" })).toBeTruthy();
    expect(view.getByRole("radio", { name: "Source playlist" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Data" }));
    expect(view.getByRole("heading", { name: "Excluded genres" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Saved genres" })).toBeTruthy();
    const excluded = view.getByRole("heading", { name: "Excluded genres" }).closest(".MuiCard-root");
    const saved = view.getByRole("heading", { name: "Saved genres" }).closest(".MuiCard-root");
    expect(excluded).toBeTruthy();
    expect(saved).toBeTruthy();
    expect(excluded?.compareDocumentPosition(saved!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.motion-peer\s*\{[^}]*gap:\s*16px/s);
    fireEvent.change(view.getByLabelText("Genre name"), { target: { value: "#archive" } });
    fireEvent.click(view.getByRole("button", { name: "Add", exact: true }));
    expect(view.getByRole("button", { name: "Remove #archive" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Sort" }));
    expect(view.getByRole("heading", { name: "Source playlist" })).toBeTruthy();
    expect(view.getByRole("group", { name: "Tools" })).toBeTruthy();
  });

  it("lets Move use every tagged playlist or one chosen source playlist", async () => {
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const move = vi.fn(async (_excluded: readonly string[], _onProgress?: (message: string) => void, _sourcePlaylistId?: string) => ({ groups: [], choices: {}, destinations: [] }));
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [
          { id: "saved-tracks", name: "Liked Songs", description: "", trackCount: 1, canAddTracks: false },
          { id: "mix", name: "Friday Mix", description: "", trackCount: 1, canAddTracks: true },
        ];
      },
      move,
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Move" }));
    expect(view.getByRole("radio", { name: "All playlists" })).toHaveProperty("checked", true);
    expect(view.getByText("Move gathers every main artist from the tagged playlists you can edit, or from one source playlist you pick. You choose where each artist should go.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    expect(view.getByText("Choose All playlists to gather artists from the tagged playlists you can edit, or Source playlist to gather artists from one playlist you pick.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" })).toBeNull();
    fireEvent.click(view.getByRole("radio", { name: "Source playlist" }));
    expect(view.getByRole("heading", { name: "Source playlist" })).toBeTruthy();
    expect(view.getByRole("option", { name: /Friday Mix/ })).toBeTruthy();
    expect(view.getByRole("option", { name: /Liked Songs/ })).toBeTruthy();
    const moveButton = within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Move" }) as HTMLButtonElement;
    expect(moveButton.disabled).toBe(true);
    fireEvent.click(view.getByRole("option", { name: /Friday Mix/ }));
    expect(moveButton.disabled).toBe(false);
    fireEvent.click(moveButton);
    await expect.poll(() => move.mock.calls.length).toBe(1);
    expect(move.mock.calls[0]?.[2]).toBe("mix");
  });

  it("keeps an 8px gap between a screen title and its description", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const heading = await view.findByRole("heading", { name: "Source playlist" });
    expect(heading.parentElement?.classList.contains("copy-block")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.copy-block\s*\{[^}]*gap:\s*8px/s);
    expect(css).toMatch(/\.track-heading\s*\{[^}]*gap:\s*8px/s);
  });

  it("keeps an 8px gap above the Settings phone hint", async () => {
    const described = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const view = within(render(<App controller={described} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Settings" }));
    const hint = await view.findByText(
      "On your phone, tap Share, then Add to Home Screen. Sign-in opens in the browser and comes back to the redirect address.",
    );
    expect(hint.classList.contains("settings-phone-hint")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.settings-phone-hint\.MuiTypography-root\s*\{[^}]*margin-top:\s*8px/s);
  });

  it("searches saved artists on the Data tab", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async exportMemory() {
        return {
          version: 1 as const,
          artistTags: [{ providerId: "library", artistId: "ada", artistName: "Ada", tags: ["#post_punk"], updatedAt: "t" }],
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
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const tools = within(await view.findByRole("group", { name: "Tools" }));
    fireEvent.click(tools.getByRole("button", { name: "Data" }));
    expect(await view.findByRole("heading", { name: "Saved genres" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Saved genres" }).closest(".MuiCard-root")).toBeTruthy();
    expect(await view.findByText("Ada")).toBeTruthy();
    const artistCard = view.getByRole("heading", { name: "Ada" }).closest(".track-card");
    expect(artistCard?.classList.contains("MuiPaper-outlined")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).not.toMatch(/\.data-screen \.track-card\.MuiCard-root\s*\{[^}]*background:\s*var\(--surface-inset\)/s);
    expect(css).toMatch(/\.data-screen \.track-card\.MuiPaper-outlined\s*\{[^}]*background:\s*transparent/s);
    expect(view.queryByText("#post_punk")).toBeNull();
    expect(view.getByText("#punk_rock")).toBeTruthy();
    expect(view.getByText("#gothic_rock")).toBeTruthy();
    expect(within(artistCard as HTMLElement).queryByText("Saved genres")).toBeNull();
    fireEvent.change(view.getByLabelText("Search saved genres"), { target: { value: "jazz" } });
    expect(view.queryByText("Ada")).toBeNull();
    expect(view.getByText("No artists match your search.")).toBeTruthy();
  });

  it("saves edited genre tags from the Data tab only after Save", async () => {
    const saved: Array<{ artistId: string; tags: string[] }>[] = [];
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async exportMemory() {
        return {
          version: 1 as const,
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
      },
      async saveArtistGenres(changes: Array<{ artistId: string; tags: string[] }>) {
        saved.push(changes);
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Data" }));
    expect(await view.findByRole("heading", { name: "Ada" })).toBeTruthy();
    const save = view.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(view.getByRole("button", { name: "Remove #gothic_rock" }));
    expect(save.disabled).toBe(false);
    expect(saved).toEqual([]);
    fireEvent.click(save);
    await expect.poll(() => saved).toEqual([[{ artistId: "ada", tags: [] }]]);
    await expect.poll(() => (view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("locks Data while a new artist is being added and saves that artist", async () => {
    const added: Array<{ name: string; tags: string[] }> = [];
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async exportMemory() {
        return {
          version: 1 as const,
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
      },
      async addArtist(artist: { name: string; tags: string[] }) {
        added.push(artist);
        return true;
      },
      async removeArtist() {},
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Data" }));
    expect(await view.findByRole("heading", { name: "Ada" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    expect((view.getByLabelText("Search saved genres") as HTMLInputElement).disabled).toBe(true);
    expect(view.queryByRole("button", { name: "Reload playlists" })).toBeNull();
    expect(view.queryByRole("button", { name: "Reload genres" })).toBeNull();
    const discard = view.getByRole("button", { name: "Discard" });
    expect(discard.classList.contains("nav-compact")).toBe(true);
    expect(discard.querySelector(".MuiButton-startIcon")).toBeTruthy();
    expect(discard.querySelector(".nav-label")?.textContent).toBe("Discard");
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(view.getByLabelText("Artist name"), { target: { value: "Ploho" } });
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    await expect.poll(() => added).toEqual([{ name: "Ploho", tags: [] }]);
  });

  it("discards a new artist card and brings the reload buttons back", async () => {
    const added: Array<{ name: string; tags: string[] }> = [];
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async exportMemory() {
        return {
          version: 1 as const,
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
      },
      async addArtist(artist: { name: string; tags: string[] }) {
        added.push(artist);
        return true;
      },
      async removeArtist() {},
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(within(await view.findByRole("group", { name: "Tools" })).getByRole("button", { name: "Data" }));
    expect(await view.findByRole("heading", { name: "Ada" })).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Add artist" }));
    fireEvent.change(view.getByLabelText("Artist name"), { target: { value: "Ploho" } });
    fireEvent.click(view.getByRole("button", { name: "Discard" }));
    expect(view.queryByLabelText("Artist name")).toBeNull();
    expect(view.getByRole("button", { name: "Add artist" })).toBeTruthy();
    expect((view.getByLabelText("Search saved genres") as HTMLInputElement).disabled).toBe(false);
    expect(view.getByRole("button", { name: "Reload playlists" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Reload genres" })).toBeTruthy();
    expect(view.queryByRole("button", { name: "Discard" })).toBeNull();
    expect(added).toEqual([]);
    expect((view.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("reloads genres from the playlists already loaded", async () => {
    const seen: string[] = [];
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async reloadGenres(playlists: { id: string }[]) {
        seen.push(...playlists.map((playlist) => playlist.id));
        return { artists: 2, lookupFailed: 0 };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    fireEvent.click(await view.findByRole("button", { name: "Reload genres" }));
    expect(seen).toEqual(["p"]);
    expect(await view.findByText("Saved genres for 2 artists.")).toBeTruthy();
  });

  it("blocks the app when local storage cannot save work", () => {
    render(<App controller={null} storageAvailable={false} />);
    expect(screen.getByText("This browser cannot save your work, so sorting is unavailable.")).toBeTruthy();
  });

  it("returns from settings and from help when the system goes back", async () => {
    localStorage.setItem("genre-box.how-it-works-seen", "1");
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    expect(view.getByRole("heading", { name: "Settings" })).toBeTruthy();
    history.back();
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    expect(view.queryByRole("heading", { name: "Settings" })).toBeNull();

    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    expect(view.getByRole("heading", { name: "How it works" })).toBeTruthy();
    history.back();
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" })).toBeNull();

    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    fireEvent.click(view.getByRole("button", { name: "Main page" }));
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
    fireEvent.click(bar.getByRole("button", { name: "Settings" }));
    expect(view.getByRole("heading", { name: "Settings" })).toBeTruthy();
    history.back();
    expect(await view.findByRole("heading", { name: "Source playlist" })).toBeTruthy();
  });

  it("shows Settings only on the main tool page", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async loadDraft() {
        return {
          sourcePlaylistId: "p",
          creates: [],
          rows: [
            {
              key: "t1",
              item: { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "a", name: "Artist" }] },
              state: "ready" as const,
              tags: ["#post_punk"],
              suggestions: [],
              destinations: [{ kind: "existing" as const, playlistId: "dest", name: "Dest", alreadyPresent: false }],
            },
          ],
        };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const bar = within(await view.findByRole("banner"));
    expect(bar.getByRole("button", { name: "Settings" })).toBeTruthy();
    fireEvent.click(await view.findByRole("button", { name: "Resume sort" }));
    expect(await view.findByRole("button", { name: /Ready/ })).toBeTruthy();
    expect(bar.queryByRole("button", { name: "Settings" })).toBeNull();
    expect(bar.queryByRole("button", { name: "Main page" })).toBeNull();
  });

  it("opens the saved sort result when an update stopped partway, even if the quota is used up", async () => {
    const signedIn = {
      ...controller,
      quotaRetryAt: () => ({ at: Date.now() + 60_000, exact: false as const }),
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async loadDraft() {
        return {
          sourcePlaylistId: "p",
          creates: [],
          rows: [
            {
              key: "t1",
              item: { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "a", name: "Artist" }] },
              state: "ready" as const,
              tags: ["#post_punk"],
              suggestions: [],
              destinations: [{ kind: "existing" as const, playlistId: "dest", name: "Dest", alreadyPresent: false }],
            },
          ],
        };
      },
      lastResult: () => ({
        created: [],
        added: [{ playlistId: "dest", trackIds: ["t1"] }],
        alreadyPresent: [],
        failed: [],
        parts: [
          { id: "add:dest:t1", action: "add" as const, status: "done" as const, playlistId: "dest", trackIds: ["t1"] },
          { id: "add:dest:t2", action: "add" as const, status: "pending" as const, playlistId: "dest", trackIds: ["t2"] },
        ],
        stopped: { reason: "quota" as const, message: "quota" },
      }),
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const resume = await view.findByRole("button", { name: "Resume sort" });
    expect(resume).toHaveProperty("disabled", false);
    fireEvent.click(resume);
    expect(await view.findByRole("heading", { name: "Result" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
  });

  it("lets an unfinished sort plan open during a quota stop, and keeps Update disabled", async () => {
    const signedIn = {
      ...controller,
      quotaRetryAt: () => ({ at: Date.now() + 60_000, exact: false as const }),
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
      async loadDraft() {
        return {
          sourcePlaylistId: "p",
          creates: [],
          rows: [
            {
              key: "t1",
              item: { id: "t1", name: "Song", kind: "track" as const, artists: [{ id: "a", name: "Artist" }] },
              state: "ready" as const,
              tags: ["#post_punk"],
              suggestions: [],
              destinations: [{ kind: "existing" as const, playlistId: "dest", name: "Dest", alreadyPresent: false }],
            },
          ],
        };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const resume = await view.findByRole("button", { name: "Resume sort" });
    expect(resume).toHaveProperty("disabled", false);
    fireEvent.click(resume);
    expect(await view.findByRole("button", { name: /Ready/ })).toBeTruthy();
    expect(view.getByRole("button", { name: "Update 1 playlist" })).toHaveProperty("disabled", true);
  });

  it("shows the empty playlist view outside the source card", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    const empty = await view.findByText("No playlists loaded yet.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Source playlist" }).closest(".MuiCard-root")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
  });

  it("shows the empty playlist search view outside the source card", async () => {
    const signedIn = {
      ...controller,
      async getAccount() {
        return { providerId: "library", providerLabel: "Example Library", userLabel: "Ada" };
      },
      async listPlaylists() {
        return [{ id: "p", name: "Kept", description: "", trackCount: 1, canAddTracks: true }];
      },
    } satisfies AppController;
    const view = within(render(<App controller={signedIn} storageAvailable />).container);
    expect(await view.findByRole("option", { name: /Kept/ })).toBeTruthy();
    fireEvent.change(view.getByLabelText("Search playlists"), { target: { value: "zzzz" } });
    const empty = view.getByText("No playlists match your search.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.getByLabelText("Search playlists")).toBeTruthy();
  });
});
