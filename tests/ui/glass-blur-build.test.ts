import { execSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const outDir = resolve("dist-glass-blur");

function productionCss() {
  rmSync(outDir, { recursive: true, force: true });
  execSync(`npx vite build --outDir ${JSON.stringify(outDir)} --emptyOutDir`, {
    stdio: "pipe",
    env: { ...process.env, VITE_DISCOGS_KEY: "", VITE_DISCOGS_SECRET: "" },
  });
  const cssName = readdirSync(resolve(outDir, "assets")).find((name) => name.endsWith(".css"));
  if (!cssName) throw new Error("production CSS missing");
  return readFileSync(resolve(outDir, "assets", cssName), "utf8");
}

function ruleBody(css: string, selector: string) {
  const start = css.indexOf(`${selector}{`);
  if (start < 0) return "";
  const from = start + selector.length + 1;
  return css.slice(from, css.indexOf("}", from));
}

describe("Glass blur in production CSS", () => {
  afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  it("keeps standard backdrop-filter so Chrome, Firefox, and Safari can blur Glass surfaces", () => {
    const css = productionCss();
    expect(css).toMatch(/(^|[^-\w])backdrop-filter:blur\(12px\)/);
    expect(css).toMatch(/-webkit-backdrop-filter:blur\(12px\)/);

    const surfaces = css.match(/\[data-theme=glass\] \.MuiCard-root,[^{]+\{[^}]+\}/)?.[0] ?? "";
    expect(surfaces).toContain(".app-bar-fixed.MuiAppBar-root");
    expect(surfaces).toContain(".bottom-nav");
    expect(surfaces).toContain(".choice-bar");
    expect(surfaces).toContain(".MuiButton-outlined");
    expect(surfaces).toMatch(/(^|[^-\w])backdrop-filter:blur\(12px\)/);

    expect(ruleBody(css, "[data-theme=glass] .MuiButton-contained")).toMatch(
      /(^|[^-\w])backdrop-filter:blur\(12px\)/,
    );
    expect(ruleBody(css, "[data-theme=glass] .MuiIconButton-root")).toMatch(
      /(^|[^-\w])backdrop-filter:blur\(12px\)/,
    );
    expect(ruleBody(css, "[data-theme=glass] .choice-fill")).toMatch(
      /(^|[^-\w])backdrop-filter:blur\(12px\)/,
    );
  });
});
