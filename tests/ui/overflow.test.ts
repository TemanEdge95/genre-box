import { describe, expect, it } from "vitest";

describe("text overflow", () => {
  it("clips long strings inside cards, the app bar, tabs, and chips", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.MuiCard-root,\s*\.MuiCardContent-root\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.app-bar\.MuiToolbar-root\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.brand\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.tag-chip\.MuiChip-root\s*\{[^}]*max-width:\s*100%/s);
    expect(css).toMatch(/\.tag-chip \.MuiChip-label\s*\{[^}]*text-overflow:\s*ellipsis/s);
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6/s);
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/\.choice-bar\.is-tools \.MuiToggleButton-root\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toMatch(/\.choice-bar\s*\{[^}]*padding:\s*4px/s);
    expect(css).toMatch(/\.choice-bar \.MuiToggleButton-root\s*\{[^}]*padding:\s*12px 4px/s);
    expect(css).toMatch(/\.choice-bar\.is-tools \.MuiToggleButton-root\s*\{[^}]*min-width:\s*min-content/s);
    expect(css).toMatch(/\.choice-label\s*\{[^}]*text-overflow:\s*ellipsis/s);
  });
});
