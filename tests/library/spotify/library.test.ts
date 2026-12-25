import { describe, expect, it, vi } from "vitest";
import { createSpotifyLibrary, spotifyRedirectUri, spotifySignInPending } from "../../../src/library/spotify/library";
import { en } from "../../../src/text/en";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => values.clear(),
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  } satisfies Storage;
}

describe("createSpotifyLibrary", () => {
  it("retries a rate limit and then batches track adds", async () => {
    const sleeps: number[] = [];
    const limits: number[] = [];
    let calls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls += 1;
      if (url.includes("/items") && calls === 1) {
        return new Response("", { status: 429, headers: { "Retry-After": "0" } });
      }
      if (url.endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      if (url.includes("/me/playlists") && !url.includes("?")) {
        return Response.json({ id: "created", name: "Post Punk", description: "#post_punk" });
      }
      return Response.json({ items: [], next: null });
    });
    const tokens = storage();
    const library = createSpotifyLibrary({
      fetch: fetchMock,
      storage: tokens,
      session: storage(),
      redirectUri: "http://localhost/callback",
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      onRateLimit: (seconds) => {
        limits.push(seconds);
      },
      randomBytes: () => new Uint8Array(64).fill(3),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setValue("client-id", "client");
    tokens.setItem(
      "genre-box.spotify.tokens",
      JSON.stringify({ access_token: "token", refresh_token: "refresh", expires_at: 9_999_999_999_999 }),
    );
    await library.addTracks("p1", Array.from({ length: 101 }, (_, index) => `t${index}`));
    const addCalls = fetchMock.mock.calls.filter((call) => String(call[0]).includes("/playlists/p1/items"));
    expect(addCalls.length).toBeGreaterThanOrEqual(3);
    expect(sleeps).toEqual([1000]);
    expect(limits).toEqual([1]);
    await library.removeTracks("p1", ["t1", "t2"]);
    const removeCall = fetchMock.mock.calls.find((call) => {
      const init = call[1] as RequestInit | undefined;
      return String(call[0]).includes("/playlists/p1/items") && init?.method === "DELETE";
    });
    expect(removeCall).toBeTruthy();
    expect(JSON.parse(String((removeCall?.[1] as RequestInit).body))).toEqual({
      items: [{ uri: "spotify:track:t1" }, { uri: "spotify:track:t2" }],
    });
    await library.removeTracks("saved-tracks", ["t1", "t2"]);
    const likedRemove = fetchMock.mock.calls.find((call) => {
      const init = call[1] as RequestInit | undefined;
      return String(call[0]).includes("/me/tracks") && init?.method === "DELETE";
    });
    expect(likedRemove).toBeTruthy();
    expect(JSON.parse(String((likedRemove?.[1] as RequestInit).body))).toEqual({ ids: ["t1", "t2"] });
  });

  function signedIn(fetchMock: (input: RequestInfo | URL) => Promise<Response>, sleep: (ms: number) => Promise<void>) {
    const tokens = storage();
    const library = createSpotifyLibrary({
      fetch: fetchMock,
      storage: tokens,
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep,
      randomBytes: () => new Uint8Array(64).fill(3),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setValue("client-id", "client");
    tokens.setItem(
      "genre-box.spotify.tokens",
      JSON.stringify({ access_token: "token", refresh_token: "refresh", expires_at: 9_999_999_999_999 }),
    );
    return library;
  }

  describe("keeping the sign-in", () => {
    const stored = (tokens: Storage) => JSON.parse(tokens.getItem("genre-box.spotify.tokens") ?? "null") as Record<string, unknown> | null;
    function library(fetchMock: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>, saved: Record<string, unknown>) {
      const tokens = storage();
      const spotify = createSpotifyLibrary({
        fetch: fetchMock,
        storage: tokens,
        session: storage(),
        redirectUri: "http://127.0.0.1:5173/callback",
        sleep: async () => {},
        randomBytes: () => new Uint8Array(64).fill(3),
        navigate: () => {},
        readLocation: () => ({ search: "" }),
      });
      spotify.setValue("client-id", "client");
      tokens.setItem("genre-box.spotify.tokens", JSON.stringify(saved));
      return { spotify, tokens };
    }
    const bearer = (init?: RequestInit) => new Headers(init?.headers).get("Authorization");
    const refreshed = Response.json({ access_token: "fresh", refresh_token: "rotated", expires_in: 3600 });

    it("replaces an access token that has run out before asking for the account", async () => {
      const seen: Array<string | null> = [];
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes("/api/token")) return refreshed.clone();
        seen.push(bearer(init));
        return Response.json({ id: "me", display_name: "Me" });
      });
      const { spotify, tokens } = library(fetchMock, { access_token: "old", refresh_token: "refresh", expires_at: Date.now() - 1000 });
      expect(await spotify.getAccount()).toMatchObject({ userLabel: "Me" });
      expect(seen).toEqual(["Bearer fresh"]);
      const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body));
      expect(Object.fromEntries(body)).toEqual({ grant_type: "refresh_token", refresh_token: "refresh", client_id: "client" });
      expect(stored(tokens)).toMatchObject({ access_token: "fresh", refresh_token: "rotated" });
    });

    it("keeps the old refresh token when Spotify sends no new one", async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/api/token")
          ? Response.json({ access_token: "fresh", expires_in: 3600 })
          : Response.json({ id: "me" }),
      );
      const { spotify, tokens } = library(fetchMock, { access_token: "old", refresh_token: "refresh", expires_at: 1 });
      await spotify.getAccount();
      expect(stored(tokens)).toMatchObject({ access_token: "fresh", refresh_token: "refresh" });
    });

    it("does not refresh a token that is still good", async () => {
      const fetchMock = vi.fn(async () => Response.json({ id: "me" }));
      const { spotify } = library(fetchMock, { access_token: "good", refresh_token: "refresh", expires_at: Date.now() + 3_600_000 });
      await spotify.getAccount();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("refreshes once and tries again when a token that looks good is refused", async () => {
      let accountCalls = 0;
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes("/api/token")) return refreshed.clone();
        accountCalls += 1;
        return bearer(init) === "Bearer fresh" ? Response.json({ id: "me", display_name: "Me" }) : new Response("", { status: 401 });
      });
      const { spotify } = library(fetchMock, { access_token: "revoked", refresh_token: "refresh", expires_at: Date.now() + 3_600_000 });
      expect(await spotify.getAccount()).toMatchObject({ userLabel: "Me" });
      expect(accountCalls).toBe(2);
    });

    it("shares one refresh between requests made at the same time", async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/api/token") ? refreshed.clone() : Response.json({ items: [], next: null }),
      );
      const { spotify } = library(fetchMock, { access_token: "old", refresh_token: "refresh", expires_at: 1 });
      await Promise.all([spotify.getItems("p1"), spotify.getItems("p2")]);
      expect(fetchMock.mock.calls.filter((call) => String(call[0]).includes("/api/token"))).toHaveLength(1);
    });

    it("does not call the library with an empty client id when a saved sign-in needs a refresh", async () => {
      const fetchMock = vi.fn(async () => new Response("", { status: 401 }));
      const tokens = storage();
      const spotify = createSpotifyLibrary({
        fetch: fetchMock,
        storage: tokens,
        session: storage(),
        redirectUri: "http://127.0.0.1:5173/callback",
        sleep: async () => {},
        randomBytes: () => new Uint8Array(64),
        navigate: () => {},
        readLocation: () => ({ search: "" }),
      });
      tokens.setItem(
        "genre-box.spotify.tokens",
        JSON.stringify({ access_token: "old", refresh_token: "refresh", expires_at: 1 }),
      );
      expect(spotify.getValue("client-id")).toBe("");
      expect(await spotify.getAccount()).toBeNull();
      await expect(spotify.checkQuota()).rejects.toThrow("Save the library client ID, then connect again.");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("ends the session when Spotify refuses the refresh token", async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/api/token")
          ? Response.json({ error: "invalid_grant" }, { status: 400 })
          : new Response("", { status: 401 }),
      );
      const { spotify, tokens } = library(fetchMock, { access_token: "old", refresh_token: "gone", expires_at: 1 });
      expect(await spotify.getAccount()).toBeNull();
      expect(tokens.getItem("genre-box.spotify.tokens")).toBeNull();
    });

    it("keeps the session when Spotify cannot be reached to refresh", async () => {
      const fetchMock = vi.fn(async () => {
        throw new TypeError("offline");
      });
      const { spotify, tokens } = library(fetchMock, { access_token: "old", refresh_token: "refresh", expires_at: 1 });
      expect(await spotify.getAccount()).toMatchObject({ providerLabel: "Spotify" });
      expect(stored(tokens)).toMatchObject({ refresh_token: "refresh" });
    });

    it("uses the localized unknown account mark when the library hides the name", async () => {
      const fetchMock = vi.fn(async () =>
        Response.json({ error: { status: 403, message: "Spotify is unavailable in this country" } }, { status: 403 }),
      );
      const { spotify } = library(fetchMock, { access_token: "token", refresh_token: "refresh", expires_at: Date.now() + 3_600_000 });
      expect(await spotify.getAccount()).toMatchObject({ userLabel: en.account.unknown });
    });

    it("keeps the session when the account check is refused but the tokens are still saved", async () => {
      const fetchMock = vi.fn(async () =>
        Response.json({ error: { status: 403, message: "Spotify is unavailable in this country" } }, { status: 403 }),
      );
      const { spotify, tokens } = library(fetchMock, { access_token: "token", refresh_token: "refresh", expires_at: Date.now() + 3_600_000 });
      tokens.setItem(
        "genre-box.spotify.account",
        JSON.stringify({ providerId: "spotify", providerLabel: "Spotify", userLabel: "Ada" }),
      );
      expect(await spotify.getAccount()).toMatchObject({ userLabel: "Ada" });
      expect(stored(tokens)).toMatchObject({ access_token: "token", refresh_token: "refresh" });
    });
  });

  it("stops at once on a quota error instead of waiting", async () => {
    const sleep = vi.fn(async () => {});
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      return Response.json(
        { error: { status: 429, message: "Too many requests", reason: "QUOTA_EXCEEDED" } },
        { status: 429 },
      );
    });
    const library = signedIn(fetchMock, sleep);
    await expect(library.listPlaylists()).rejects.toMatchObject({ name: "LibraryQuotaError", retryAt: null });
    expect(sleep).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.filter((call) => String(call[0]).includes("/me/playlists"))).toHaveLength(1);
  });

  it("reads the library's return time from a quota error when the browser can see it", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json(
        { error: { status: 429, message: "Too many requests", reason: "QUOTA_EXCEEDED" } },
        { status: 429, headers: { "Retry-After": "7200" } },
      ),
    );
    const library = signedIn(fetchMock, async () => {});
    const error = await library.checkQuota().then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toMatchObject({ name: "LibraryQuotaError" });
    const retryAt = (error as { retryAt: number }).retryAt;
    expect(retryAt).toBeGreaterThan(Date.now() + 7_000 * 1000);
    expect(retryAt).toBeLessThan(Date.now() + 7_300 * 1000);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/me/playlists?limit=1");
  });

  it("lists saved tracks as a playlist and reads them from there", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      if (url.includes("/me/tracks")) {
        return Response.json({
          items: [{ track: { id: "t1", name: "Song", type: "track", artists: [{ id: "a", name: "Ada" }] } }],
          total: 4,
          next: null,
        });
      }
      return Response.json({ items: [{ id: "p1", name: "Post Punk", owner: { id: "me" } }], next: null });
    });
    const library = signedIn(fetchMock, async () => {});
    const playlists = await library.listPlaylists();
    expect(playlists[0]).toMatchObject({ name: "Liked Songs", trackCount: 4, canAddTracks: false, owned: true });
    expect(playlists.map((playlist) => playlist.name)).toContain("Post Punk");
    const items = await library.getItems(playlists[0]!.id);
    expect(items[0]).toMatchObject({ id: "t1", name: "Song", artists: [{ id: "a", name: "Ada" }] });
  });

  it("lists playlists the user made and Liked Songs, and leaves followed playlists out", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      if (url.includes("/me/tracks")) return Response.json({ items: [], total: 2, next: null });
      return Response.json({
        items: [
          { id: "mine", name: "Mine", owner: { id: "me" }, collaborative: false },
          { id: "followed", name: "Followed", description: "#post_punk", owner: { id: "other" }, collaborative: false },
          { id: "shared", name: "Shared", description: "#darkwave", owner: { id: "other" }, collaborative: true },
        ],
        next: null,
      });
    });
    const library = signedIn(fetchMock, async () => {});
    const playlists = await library.listPlaylists();
    expect(playlists.map((playlist) => playlist.name)).toEqual(["Liked Songs", "Mine"]);
  });

  it("loads the next playlist page from the current-user address when Spotify points at a removed user address", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      if (url.includes("/me/tracks")) return Response.json({ items: [], total: 0, next: null });
      if (url.includes("/users/") && url.includes("/playlists")) {
        return Response.json({ error: { status: 403, message: "Forbidden" } }, { status: 403 });
      }
      if (url.includes("/me/playlists") && url.includes("offset=50")) {
        return Response.json({ items: [{ id: "p2", name: "Second", owner: { id: "me" } }], next: null });
      }
      if (url.includes("/me/playlists")) {
        return Response.json({
          items: [{ id: "p1", name: "First", owner: { id: "me" } }],
          next: "https://api.spotify.com/v1/users/me/playlists?offset=50&limit=50",
        });
      }
      return Response.json({ items: [], next: null });
    });
    const library = signedIn(fetchMock, async () => {});
    const playlists = await library.listPlaylists();
    expect(playlists.map((playlist) => playlist.name)).toEqual(["Liked Songs", "First", "Second"]);
    expect(fetchMock.mock.calls.map((call) => String(call[0])).some((url) => url.includes("/users/"))).toBe(false);
  });

  it("asks for large pages", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/me")) return Response.json({ id: "me", display_name: "Me" });
      return Response.json({ items: [], next: null });
    });
    const library = signedIn(fetchMock, async () => {});
    await library.listPlaylists();
    await library.getItems("p1");
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain("https://api.spotify.com/v1/me/playlists?limit=50");
    expect(urls).toContain("https://api.spotify.com/v1/playlists/p1/items?limit=100");
  });

  it("exchanges a matching sign-in code", async () => {
    const saved = storage();
    const session = storage();
    saved.setItem("genre-box.spotify.verifier", "verifier");
    saved.setItem("genre-box.spotify.state", "state");
    saved.setItem("genre-box.spotify.client-id", "client");
    let finished = false;
    const library = createSpotifyLibrary({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/api/token")) {
          return Response.json({ access_token: "token", refresh_token: "refresh", expires_in: 3600 });
        }
        return Response.json({ id: "me", display_name: "Me" });
      }),
      storage: saved,
      session,
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: "?code=abc&state=state" }),
      finishRedirect: () => {
        finished = true;
      },
    });
    expect(await library.getAccount()).toEqual({ providerId: "spotify", providerLabel: "Spotify", userLabel: "Me" });
    expect(finished).toBe(true);
    expect(saved.getItem("genre-box.spotify.verifier")).toBeNull();
  });

  it("finishes sign-in after the app is opened again", async () => {
    const saved = storage();
    const first = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: saved,
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    first.setValue("client-id", "client");
    void first.connect();
    const state = saved.getItem("genre-box.spotify.state");
    expect(saved.getItem("genre-box.spotify.verifier")).toBeTruthy();
    expect(state).toBeTruthy();
    const reopened = createSpotifyLibrary({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/api/token")) {
          return Response.json({ access_token: "token", refresh_token: "refresh", expires_in: 3600 });
        }
        return Response.json({ id: "me", display_name: "Me" });
      }),
      storage: saved,
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: `?code=abc&state=${state}` }),
    });
    expect(await reopened.getAccount()).toEqual({ providerId: "spotify", providerLabel: "Spotify", userLabel: "Me" });
    expect(saved.getItem("genre-box.spotify.tokens")).toBeTruthy();
  });

  it("leaves the client id empty until the user saves one", async () => {
    let url = "";
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: storage(),
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: (next) => {
        url = next;
      },
      readLocation: () => ({ search: "" }),
    });
    expect(spotifyRedirectUri("http://localhost:5173/callback")).toBe("http://127.0.0.1:5173/callback");
    expect(library.getValue("client-id")).toBe("");
    expect(library.isConfigured()).toBe(false);
    expect(library.setupPage?.href).toBe("https://developer.spotify.com/dashboard");
    await library.connect();
    expect(url).toBe("");
    library.setValue("client-id", "mine");
    expect(library.getValue("client-id")).toBe("mine");
    expect(library.isConfigured()).toBe(true);
    await library.connect();
    expect(url).toContain("client_id=mine");
    library.setValue("client-id", "  ");
    expect(library.getValue("client-id")).toBe("");
    expect(library.isConfigured()).toBe(false);
  });

  it("opens Spotify before connect returns, so the tap can leave the page", () => {
    let url = "";
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: storage(),
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: (next) => {
        url = next;
      },
      readLocation: () => ({ search: "" }),
    });
    library.setValue("client-id", "client");
    void library.connect();
    expect(url).toContain("https://accounts.spotify.com/authorize");
  });

  it("describes its setup through the shared setup interface", () => {
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: storage(),
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    expect(library.fields).toHaveLength(1);
    expect(library.fields[0]?.hint).toBe("The ID of the application that signs you in.");
    expect(library.details).toEqual([{ label: "Redirect address", value: "http://127.0.0.1:5173/callback" }]);
    expect(library.isConfigured()).toBe(false);
    expect(library.getValue("unknown")).toBe("");
    library.setValue("unknown", "ignored");
    expect(library.getValue("client-id")).toBe("");
  });

  it("forgets the client id when the user disconnects", async () => {
    const tokens = storage();
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: tokens,
      session: storage(),
      redirectUri: "http://127.0.0.1:5173/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setValue("client-id", "mine");
    tokens.setItem("genre-box.spotify.tokens", JSON.stringify({ access_token: "a", refresh_token: "r", expires_at: Date.now() + 3_600_000 }));
    await library.disconnect();
    expect(library.getValue("client-id")).toBe("");
    expect(library.isConfigured()).toBe(false);
    expect(tokens.getItem("genre-box.spotify.tokens")).toBeNull();
  });

  it("clears the session when the client id changes", async () => {
    const tokens = storage();
    const library = createSpotifyLibrary({
      fetch: vi.fn(),
      storage: tokens,
      session: storage(),
      redirectUri: "http://localhost/callback",
      sleep: async () => {},
      randomBytes: () => new Uint8Array(64),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setValue("client-id", "one");
    tokens.setItem("genre-box.spotify.tokens", "{}");
    library.setValue("client-id", "two");
    expect(tokens.getItem("genre-box.spotify.tokens")).toBeNull();
    expect(await library.getAccount()).toBeNull();
  });

  it("knows when a sign-in is waiting to finish", () => {
    const saved = storage();
    const session = storage();
    expect(spotifySignInPending(saved, session)).toBe(false);
    saved.setItem("genre-box.spotify.verifier", "verifier");
    saved.setItem("genre-box.spotify.state", "state");
    expect(spotifySignInPending(saved, session)).toBe(true);
  });
});
