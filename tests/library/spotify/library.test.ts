import { describe, expect, it, vi } from "vitest";
import { createSpotifyLibrary } from "../../../src/library/spotify/library";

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
    let calls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls += 1;
      if (url.includes("/tracks") && calls === 1) {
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
      randomBytes: () => new Uint8Array(64).fill(3),
      navigate: () => {},
      readLocation: () => ({ search: "" }),
    });
    library.setClientId("client");
    tokens.setItem(
      "genre-box.spotify.tokens",
      JSON.stringify({ access_token: "token", refresh_token: "refresh", expires_at: 9_999_999_999_999 }),
    );
    await library.addTracks("p1", Array.from({ length: 101 }, (_, index) => `t${index}`));
    const addCalls = fetchMock.mock.calls.filter((call) => String(call[0]).includes("/playlists/p1/tracks"));
    expect(addCalls.length).toBeGreaterThanOrEqual(3);
    expect(sleeps).toEqual([0]);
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
    library.setClientId("one");
    tokens.setItem("genre-box.spotify.tokens", "{}");
    library.setClientId("two");
    expect(tokens.getItem("genre-box.spotify.tokens")).toBeNull();
    expect(await library.getAccount()).toBeNull();
  });
});
