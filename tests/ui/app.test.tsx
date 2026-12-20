import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { testBrand } from "../support/brand";
import { App } from "../../src/ui/App";
import type { AppController } from "../../src/app/controller";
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
  async confirmCompare() {
    throw new Error("unused");
  },
  async retryCompare() {
    throw new Error("unused");
  },
  lastCompareResult: () => null,
  stop() {},
  resume() {},
  isStopped: () => false,
  rememberAccount() {},
  savedAccount: () => null,
  lastResult: () => null,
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

    it("offers the settings instead when the library is not set up", async () => {
      const view = within(
        render(
          <App controller={{ ...controller, setup: { ...controller.setup, isConfigured: () => false } }} storageAvailable />,
        ).container,
      );
      expect(await view.findByLabelText("Example id")).toBeTruthy();
    });
  });

  it("draws the settings the library describes and saves them back through the library", async () => {
    const saved: Array<[string, string]> = [];
    const described = {
      ...controller,
      setup: {
        ...controller.setup,
        isConfigured: () => false,
        setValue: (id: string, value: string) => void saved.push([id, value]),
      },
    } satisfies AppController;
    const view = within(render(<App controller={described} storageAvailable />).container);
    const field = await view.findByLabelText("Example id");
    expect(view.getByRole("heading", { name: "Account" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "API" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Memory" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Import memory" })).toBeTruthy();
    expect(view.queryByRole("navigation", { name: "Settings actions" })).toBeNull();
    expect(view.queryByRole("button", { name: "Back" })).toBeNull();
    expect(view.getByText("Example detail: example-value")).toBeTruthy();
    fireEvent.change(field, { target: { value: "abc" } });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(saved).toEqual([["id", "abc"]]);
  });

  it("lists the setup of each genre source after the library and saves it too", async () => {
    const saved: Array<[string, string]> = [];
    const described = {
      ...controller,
      setup: { ...controller.setup, isConfigured: () => false },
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
    } satisfies AppController;
    const view = within(render(<App controller={described} storageAvailable />).container);
    const key = await view.findByLabelText("Extra key");
    expect((key as HTMLInputElement).value).toBe("old");
    expect(view.getByText("Extra Source")).toBeTruthy();
    fireEvent.change(key, { target: { value: "new" } });
    fireEvent.click(view.getByRole("button", { name: "Save" }));
    expect(saved).toEqual([["key", "new"]]);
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
    fireEvent.click(view.getByRole("button", { name: "Scan" }));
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
    expect(actions.textContent).toContain("Scan");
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
    expect((view.getByRole("button", { name: "Scan" }) as HTMLButtonElement).disabled).toBe(false);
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
    expect(view.queryByRole("link", { name: /Open Example Library/ })).toBeNull();
    fireEvent.click(await view.findByRole("option", { name: /Post Punk/ }));
    const link = view.getByRole("link", { name: /Open Example Library/ });
    expect(link.getAttribute("href")).toBe("https://library.example/playlist/a");
    expect(link.getAttribute("rel")).toContain("noopener");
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
    expect((view.getByLabelText("Search playlists") as HTMLInputElement).disabled).toBe(true);
    expect((view.getByRole("button", { name: "Scan" }) as HTMLButtonElement).disabled).toBe(true);
    expect((view.getByRole("button", { name: "Reload playlists" }) as HTMLButtonElement).disabled).toBe(true);
    expect((view.getByRole("button", { name: "Reload genres" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(view.getByRole("group", { name: "Tools" })).getByRole("button", { name: "Compare" }));
    expect((within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Compare" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(view.getByRole("group", { name: "Tools" })).getByRole("button", { name: "Excluded" }));
    expect((view.getByLabelText("Add a tag") as HTMLInputElement).disabled).toBe(false);
    expect((view.getByRole("button", { name: "Add tag" }) as HTMLButtonElement).disabled).toBe(false);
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
    fireEvent.click(view.getByRole("button", { name: "Scan" }));
    expect((await view.findByRole("alert")).textContent).toContain("come back after");
    expect((view.getByRole("button", { name: "Scan" }) as HTMLButtonElement).disabled).toBe(true);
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
    expect(view.getByText("Tags on the Excluded tab are left out of suggestions, saved choices, and destination playlists.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" }), { timeout: 3000 }).toBeNull();
    fireEvent.click(tools.getByRole("button", { name: "Compare" }));
    expect(view.queryByRole("heading", { name: "Source playlist" })).toBeNull();
    expect(view.getByRole("heading", { name: "Compare playlists" })).toBeTruthy();
    expect(view.queryByLabelText("Add a tag")).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "How it works" }));
    expect(view.getByText("Compare looks through the tagged playlists you can edit. Untagged playlists, and playlists with a hashtag from the Excluded tab, are left out.")).toBeTruthy();
    fireEvent.click(view.getByRole("button", { name: "Continue" }));
    expect(await view.findByRole("heading", { name: "Compare playlists" })).toBeTruthy();
    await expect.poll(() => view.queryByRole("heading", { name: "How it works" }), { timeout: 3000 }).toBeNull();
    await expect.poll(() => (history.state as { genreBox?: { help?: boolean } } | null)?.genreBox?.help ?? false).toBe(false);
    expect(within(view.getByRole("navigation", { name: "Playlist actions" })).getByRole("button", { name: "Compare" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Reload playlists" })).toBeTruthy();
    expect(view.getByRole("button", { name: "Reload genres" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Excluded" }));
    expect(view.getByRole("heading", { name: "Excluded tags" })).toBeTruthy();
    expect(within(view.getByRole("navigation", { name: "Playlist actions" })).queryByRole("button", { name: "Scan" })).toBeNull();
    expect(within(view.getByRole("navigation", { name: "Playlist actions" })).queryByRole("button", { name: "Compare" })).toBeNull();
    fireEvent.change(view.getByLabelText("Add a tag"), { target: { value: "#archive" } });
    fireEvent.click(view.getByRole("button", { name: "Add tag" }));
    expect(view.getByRole("button", { name: "Remove #archive" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Sort" }));
    expect(view.getByRole("heading", { name: "Source playlist" })).toBeTruthy();
    expect(view.getByRole("group", { name: "Tools" })).toBeTruthy();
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
      setup: { ...controller.setup, isConfigured: () => false },
    } satisfies AppController;
    const view = within(render(<App controller={described} storageAvailable />).container);
    const hint = await view.findByText(
      "On iPhone, use Share, then Add to Home Screen. Sign-in opens in the browser and returns to the redirect address.",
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
    expect(await view.findByRole("heading", { name: "Saved tags" })).toBeTruthy();
    expect(view.getByRole("heading", { name: "Saved tags" }).closest(".MuiCard-root")).toBeTruthy();
    expect(await view.findByText("Ada")).toBeTruthy();
    const artistCard = view.getByRole("heading", { name: "Ada" }).closest(".track-card");
    expect(artistCard?.classList.contains("MuiPaper-outlined")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).not.toMatch(/\.data-screen \.track-card\.MuiCard-root\s*\{[^}]*background:\s*var\(--surface-inset\)/s);
    expect(css).toMatch(/\.data-screen \.track-card\.MuiPaper-outlined\s*\{[^}]*background:\s*transparent/s);
    expect(view.queryByText("#post_punk")).toBeNull();
    expect(view.getByText("#punk_rock")).toBeTruthy();
    expect(view.getByText("#gothic_rock")).toBeTruthy();
    expect(within(artistCard as HTMLElement).queryByText("Saved tags")).toBeNull();
    fireEvent.change(view.getByLabelText("Search saved tags"), { target: { value: "jazz" } });
    expect(view.queryByText("Ada")).toBeNull();
    expect(view.getByText("No artists match your search.")).toBeTruthy();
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

  it("blocks the app when local storage cannot remember tags", () => {
    render(<App controller={null} storageAvailable={false} />);
    expect(screen.getByText(/cannot remember tags/i)).toBeTruthy();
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
    fireEvent.click(await view.findByRole("button", { name: "Resume plan" }));
    expect(await view.findByRole("button", { name: /ready/ })).toBeTruthy();
    expect(bar.queryByRole("button", { name: "Settings" })).toBeNull();
    expect(bar.queryByRole("button", { name: "Main page" })).toBeNull();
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
