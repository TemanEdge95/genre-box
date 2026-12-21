import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("screen orientation", () => {
  it("leaves phones free to rotate", () => {
    const main = readFileSync("src/main.tsx", "utf8");
    const manifest = readFileSync("vite.config.ts", "utf8");
    expect(main).not.toMatch(/lockPortrait|portrait/);
    expect(manifest).not.toMatch(/orientation:\s*"portrait"/);
  });

  it("pads the chrome for the camera cutout on every side", () => {
    const css = readFileSync("src/ui/styles.css", "utf8");
    expect(css).toMatch(/safe-area-inset-left/);
    expect(css).toMatch(/safe-area-inset-right/);
    expect(css).toMatch(/\.app-bar-fixed\.MuiAppBar-root\s*\{[^}]*padding-left:\s*env\(safe-area-inset-left\)/s);
    expect(css).toMatch(/\.app-bar-fixed\.MuiAppBar-root\s*\{[^}]*padding-right:\s*env\(safe-area-inset-right\)/s);
    expect(css).toMatch(/\.bottom-nav\s*\{[^}]*padding-left:\s*env\(safe-area-inset-left\)/s);
    expect(css).toMatch(/\.bottom-nav\s*\{[^}]*padding-right:\s*env\(safe-area-inset-right\)/s);
    expect(css).toMatch(/\.content\s*\{[^}]*padding-left:\s*max\(16px,\s*env\(safe-area-inset-left\)\)/s);
    expect(css).toMatch(/\.content\s*\{[^}]*padding-right:\s*max\(16px,\s*env\(safe-area-inset-right\)\)/s);
  });
});
