import { describe, expect, it } from "vitest";
import { appAssetPath, appBasePath, appHomePath, appRedirectUri, localSignInReturn } from "../../src/app/basePath";

const PAGES_CALLBACK = "https://temanedge95.github.io/genre-box/callback";

describe("GitHub Pages base path", () => {
  it("keeps the local app at the site root", () => {
    expect(appBasePath("/")).toBe("/");
    expect(appHomePath("/")).toBe("/");
    expect(appRedirectUri("http://127.0.0.1:5173", "/")).toBe(PAGES_CALLBACK);
    expect(appRedirectUri("http://localhost:5173", "/")).toBe(PAGES_CALLBACK);
  });

  it("puts the GitHub Pages app under /genre-box/", () => {
    expect(appBasePath("/genre-box/")).toBe("/genre-box/");
    expect(appHomePath("/genre-box/")).toBe("/genre-box/");
    expect(appRedirectUri("https://temanedge95.github.io", "/genre-box/")).toBe(
      "https://temanedge95.github.io/genre-box/callback",
    );
  });

  it("loads public files from the GitHub Pages folder", () => {
    expect(appAssetPath("icon.svg", "/")).toBe("/icon.svg");
    expect(appAssetPath("icon.svg", "/genre-box/")).toBe("/genre-box/icon.svg");
    expect(appAssetPath("/icon.svg", "/genre-box/")).toBe("/genre-box/icon.svg");
  });

  it("returns an unfinished Pages sign-in to the local app", () => {
    expect(
      localSignInReturn(`${PAGES_CALLBACK}?code=abc&state=xyz`, false),
    ).toBe("http://127.0.0.1:5173/callback?code=abc&state=xyz");
    expect(localSignInReturn(`${PAGES_CALLBACK}?code=abc&state=xyz`, true)).toBeNull();
    expect(localSignInReturn("http://127.0.0.1:5173/callback?code=abc&state=xyz", false)).toBeNull();
    expect(localSignInReturn(PAGES_CALLBACK, false)).toBeNull();
  });
});
