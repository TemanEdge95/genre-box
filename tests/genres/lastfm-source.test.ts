import { describe, expect, it, vi } from "vitest";
import { createLastFmSource } from "../../src/genres/lastfm/source";

describe("createLastFmSource", () => {
  it("returns no suggestions without a key and does not fetch", async () => {
    const fetchMock = vi.fn();
    const source = createLastFmSource({ fetch: fetchMock, storage: localStorage });
    localStorage.clear();
    expect(source.isConfigured()).toBe(false);
    expect(await source.getArtistTags("Artist")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a successful payload", async () => {
    const fetchMock = vi.fn(async () => Response.json({ toptags: { tag: [{ name: "post-punk", count: 3 }] } }));
    const source = createLastFmSource({ fetch: fetchMock, storage: localStorage });
    source.setApiKey("key");
    expect(await source.getArtistTags("Artist")).toEqual([{ tag: "#post_punk", weight: 3 }]);
  });
});
