import { describe, expect, it, vi } from "vitest";
import { createDiscogsSource } from "../../src/genres/discogs/source";
import { GenreLookupError } from "../../src/genres/types";

function storage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

const withToken = { "genre-box.discogs.token": "tok" };
const master = (title: string, style: string[], genre: string[] = ["Rock"]) => ({ title, style, genre });
const answer = (results: unknown[]) => Response.json({ results });

describe("createDiscogsSource with the app's own key", () => {
  const builtIn = { key: "app-key", secret: "app-secret" };
  const sent = (fetchMock: { mock: { calls: Array<[RequestInfo | URL, RequestInit?]> } }) =>
    new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("Authorization");

  it("is on without a saved token, and asks with the key and secret", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      answer([master("Joy Division - Closer", ["Post-Punk"]), master("Joy Division - Substance", ["Post-Punk"])]),
    );
    const source = createDiscogsSource({ fetch: fetchMock, sleep: async () => {}, storage: storage(), defaultCredentials: builtIn });
    expect(source.isConfigured()).toBe(true);
    expect((await source.getArtistTags("Joy Division")).map((suggestion) => suggestion.tag)).toEqual(["#post_punk"]);
    expect(sent(fetchMock)).toBe("Discogs key=app-key, secret=app-secret");
  });

  it("uses a personal token instead once one is saved, and falls back when it is removed", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => answer([]));
    const source = createDiscogsSource({
      fetch: fetchMock,
      sleep: async () => {},
      storage: storage(withToken),
      defaultCredentials: builtIn,
    });
    await source.getArtistTags("Someone");
    expect(sent(fetchMock)).toBe("Discogs token=tok");
    source.setValue("token", "");
    expect(source.isConfigured()).toBe(true);
    await source.getArtistTags("Someone");
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("Authorization")).toBe("Discogs key=app-key, secret=app-secret");
  });

  it("stays off when the key or the secret is empty", async () => {
    const fetchMock = vi.fn();
    for (const defaultCredentials of [{ key: "", secret: "" }, { key: "k", secret: "" }, undefined]) {
      const source = createDiscogsSource({ fetch: fetchMock, sleep: async () => {}, storage: storage(), defaultCredentials });
      expect(source.isConfigured()).toBe(false);
      expect(await source.getArtistTags("Anyone")).toEqual([]);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tells Settings that it is on by default", () => {
    const source = createDiscogsSource({ fetch: vi.fn(), sleep: async () => {}, storage: storage(), defaultCredentials: builtIn });
    expect(source.caption).toContain("On by default");
    expect(source.fields[0]?.label).toContain("optional");
    const plain = createDiscogsSource({ fetch: vi.fn(), sleep: async () => {}, storage: storage() });
    expect(plain.caption).toBeUndefined();
    expect(plain.fields[0]?.label).toBe("Discogs personal access token");
    expect(plain.fields[0]?.hint).toBe("Save a personal token so Discogs can look up genres.");
  });
});

describe("createDiscogsSource", () => {
  it("is off until a token is saved, asks nothing without one, and saves the token through its setup", async () => {
    const fetchMock = vi.fn();
    const source = createDiscogsSource({ fetch: fetchMock, sleep: async () => {}, storage: storage() });
    expect(source.isConfigured()).toBe(false);
    expect(await source.getArtistTags("Artist")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    source.setValue("token", "  abc  ");
    expect(source.getValue("token")).toBe("abc");
    expect(source.isConfigured()).toBe(true);
    source.setValue("token", "");
    expect(source.isConfigured()).toBe(false);
    expect(source.credit?.text).toBe("Data provided by Discogs");
  });

  it("counts the styles of the artist's own masters and sends the token", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      answer([
        master("Joy Division - Closer", ["Post-Punk", "Goth Rock"]),
        master("Joy Division - Unknown Pleasures", ["Post-Punk"]),
        master("Joy Division - Substance", ["Post-Punk", "New Wave"]),
        master("Somebody Else - Joy Division Tribute", ["Metal"]),
      ]),
    );
    const sleeps: number[] = [];
    const source = createDiscogsSource({
      fetch: fetchMock,
      sleep: async (ms) => void sleeps.push(ms),
      storage: storage(withToken),
    });
    expect(await source.getArtistTags("Joy Division")).toEqual([
      { tag: "#post_punk", weight: 3 },
      { tag: "#goth_rock", weight: 1 },
      { tag: "#new_wave", weight: 1 },
    ]);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get("artist")).toBe("Joy Division");
    expect(url.searchParams.get("type")).toBe("master");
    expect((fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>).Authorization).toBe("Discogs token=tok");
    expect(sleeps).toEqual([]);
  });

  it("sends the first request at once and waits only the rest of the Discogs gap before the next", async () => {
    let now = 0;
    const sleeps: number[] = [];
    const source = createDiscogsSource({
      fetch: vi.fn(async () => {
        now += 400;
        return answer([master("A - B", ["Punk"]), master("A - C", ["Punk"])]);
      }),
      sleep: async (ms) => {
        sleeps.push(ms);
        now += ms;
      },
      now: () => now,
      storage: storage(withToken),
    });
    await source.getArtistTags("A");
    await source.getArtistTags("A");
    expect(sleeps).toEqual([700]);
  });

  it("drops a style that is a tiny share of many releases", async () => {
    const many = Array.from({ length: 20 }, (_, index) => master(`Band - Album ${index}`, index === 0 ? ["Oddity", "Punk"] : ["Punk"]));
    const source = createDiscogsSource({
      fetch: vi.fn(async () => answer(many)),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect((await source.getArtistTags("Band")).map((suggestion) => suggestion.tag)).toEqual(["#punk"]);
  });

  it("keeps every style that passes the share filter, even when there are more than ten", async () => {
    const styles = Array.from({ length: 12 }, (_, index) => `Style ${index}`);
    const many = Array.from({ length: 12 }, (_, index) => master(`Band - Album ${index}`, styles));
    const source = createDiscogsSource({
      fetch: vi.fn(async () => answer(many)),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect((await source.getArtistTags("Band")).map((suggestion) => suggestion.tag)).toHaveLength(12);
  });

  it("keeps a style that is a good share of the releases even when it appears once", async () => {
    const source = createDiscogsSource({
      fetch: vi.fn(async () => answer([master("Rare Band - Only Album", ["Shoegaze"])])),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect(await source.getArtistTags("Rare Band")).toEqual([{ tag: "#shoegaze", weight: 1 }]);
  });

  it("falls back to genres when no release has a style", async () => {
    const source = createDiscogsSource({
      fetch: vi.fn(async () => answer([master("Band - A", [], ["Jazz"]), master("Band - B", [], ["Jazz", "Funk / Soul"])])),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect((await source.getArtistTags("Band")).map((suggestion) => suggestion.tag)).toEqual(["#jazz", "#funk_soul"]);
  });

  it("matches a numbered artist and ignores other artists' masters", async () => {
    const source = createDiscogsSource({
      fetch: vi.fn(async () =>
        answer([master("Boys (2) - Album", ["Pop Punk"]), master("Boys (2) - Other", ["Pop Punk"]), master("Boys Noize - X", ["Techno"])]),
      ),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect(await source.getArtistTags("Boys")).toEqual([{ tag: "#pop_punk", weight: 2 }]);
  });

  it("returns nothing for an artist with no masters", async () => {
    const source = createDiscogsSource({
      fetch: vi.fn(async () => answer([])),
      sleep: async () => {},
      storage: storage(withToken),
    });
    expect(await source.getArtistTags("Nobody")).toEqual([]);
  });

  it("says so when the token is refused, without retrying", async () => {
    const fetchMock = vi.fn(async () => new Response("no", { status: 401 }));
    const source = createDiscogsSource({ fetch: fetchMock, sleep: async () => {}, storage: storage(withToken) });
    await expect(source.getArtistTags("A")).rejects.toBeInstanceOf(GenreLookupError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("waits and retries when it is told to slow down", async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const source = createDiscogsSource({
      fetch: vi.fn(async () => {
        calls += 1;
        return calls === 1 ? new Response("slow", { status: 429 }) : answer([master("A - B", ["Punk"]), master("A - C", ["Punk"])]);
      }),
      sleep: async (ms) => void sleeps.push(ms),
      storage: storage(withToken),
    });
    expect(await source.getArtistTags("A")).toEqual([{ tag: "#punk", weight: 2 }]);
    expect(sleeps).toEqual([6000]);
  });
});
