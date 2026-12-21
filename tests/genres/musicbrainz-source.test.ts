import { describe, expect, it, vi } from "vitest";
import { createMusicBrainzSource } from "../../src/genres/musicbrainz/source";
import { GenreLookupError } from "../../src/genres/types";
import { applyLocale } from "../../src/text";

describe("createMusicBrainzSource", () => {
  it("reads genres for the best artist match and waits between requests", async () => {
    const sleeps: number[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/ws/2/artist?")) {
        return Response.json({ artists: [{ id: "mbid", score: 100, name: "Artist" }] });
      }
      return Response.json({ genres: [{ name: "post-punk", count: 3 }] });
    });
    const source = createMusicBrainzSource({
      fetch: fetchMock,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(source.isConfigured()).toBe(true);
    expect(await source.getArtistTags("Artist")).toEqual([{ tag: "#post_punk", weight: 3 }]);
    expect(sleeps).toEqual([1000, 1000]);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("/artist/mbid?inc=genres");
  });

  it("returns no suggestions when the match is weak", async () => {
    const weak = createMusicBrainzSource({
      fetch: vi.fn(async () => Response.json({ artists: [{ id: "mbid", score: 40 }] })),
      sleep: async () => {},
    });
    expect(await weak.getArtistTags("Artist")).toEqual([]);
  });

  it("retries a busy answer and then succeeds", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const source = createMusicBrainzSource({
      fetch: vi.fn(async (input: RequestInfo | URL) => {
        calls += 1;
        if (calls <= 2) return new Response("busy", { status: 503 });
        return String(input).includes("/ws/2/artist?")
          ? Response.json({ artists: [{ id: "mbid", score: 100 }] })
          : Response.json({ genres: [{ name: "punk", count: 1 }] });
      }),
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(await source.getArtistTags("Artist")).toEqual([{ tag: "#punk", weight: 1 }]);
    expect(sleeps).toEqual([1000, 2000, 4000, 1000]);
  });

  it("says so, instead of returning nothing, when the source stays busy or unreachable", async () => {
    const busy = createMusicBrainzSource({
      fetch: vi.fn(async () => new Response("busy", { status: 503 })),
      sleep: async () => {},
    });
    await expect(busy.getArtistTags("Artist")).rejects.toBeInstanceOf(GenreLookupError);
    const down = createMusicBrainzSource({
      fetch: vi.fn(async () => {
        throw new Error("down");
      }),
      sleep: async () => {},
    });
    await expect(down.getArtistTags("Artist")).rejects.toBeInstanceOf(GenreLookupError);
  });

  it("does not retry an answer that retrying cannot fix", async () => {
    const fetchMock = vi.fn(async () => new Response("no", { status: 400 }));
    const source = createMusicBrainzSource({ fetch: fetchMock, sleep: async () => {} });
    await expect(source.getArtistTags("Artist")).rejects.toBeInstanceOf(GenreLookupError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("lets a stop interrupt the lookup", async () => {
    const source = createMusicBrainzSource({
      fetch: vi.fn(async () => {
        throw Object.assign(new Error("Stopped."), { name: "AbortError" });
      }),
      sleep: async () => {},
    });
    await expect(source.getArtistTags("Artist")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("reads its name from the active locale catalog", () => {
    const source = createMusicBrainzSource({ fetch: vi.fn(), sleep: async () => {} });
    applyLocale("en");
    expect(source.label).toBe("MusicBrainz");
    applyLocale("ru");
    expect(source.label).toBe("MusicBrainz");
    applyLocale("en");
  });
});