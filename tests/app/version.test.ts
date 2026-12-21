import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bumpAppVersion, nextAppVersion } from "../../src/app/bumpVersion";

describe("app version", () => {
  it("raises the minor number by 0.1 and keeps the patch at 0", () => {
    expect(nextAppVersion("1.0.0")).toBe("1.1.0");
    expect(nextAppVersion("1.1.0")).toBe("1.2.0");
    expect(nextAppVersion("1.9.0")).toBe("1.10.0");
  });

  it("writes the next version into the app and package files", async () => {
    const root = await mkdtemp(join(tmpdir(), "genre-box-version-"));
    await mkdir(join(root, "src/app"), { recursive: true });
    await writeFile(join(root, "src/app/version.ts"), '/** Shown in Settings. */\nexport const APP_VERSION = "1.0.0";\n');
    await writeFile(join(root, "package.json"), '{\n  "name": "genre-box",\n  "version": "1.0.0"\n}\n');
    expect(await bumpAppVersion(root)).toBe("1.1.0");
    expect(await readFile(join(root, "src/app/version.ts"), "utf8")).toContain('APP_VERSION = "1.1.0"');
    expect(JSON.parse(await readFile(join(root, "package.json"), "utf8")).version).toBe("1.1.0");
  });

  it("bumps the version only for a release build or a mobile install", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.release).toMatch(/bump/);
    expect(pkg.scripts.mobile).toMatch(/bump/);
    expect(pkg.scripts.pages).toMatch(/bump/);
    expect(pkg.scripts.github).toMatch(/bump/);
    expect(pkg.scripts.build).not.toMatch(/bump/);
    expect(pkg.scripts.dev).not.toMatch(/bump/);
    expect(pkg.scripts["dev-mock"]).not.toMatch(/bump/);
    expect(pkg.scripts.test).not.toMatch(/bump/);
    expect(pkg.scripts.preview).not.toMatch(/bump/);
  });

  it("builds every production app without the Discogs key or secret", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8")) as { scripts: Record<string, string> };
    for (const name of ["build", "release", "mobile", "pages", "github"]) {
      expect(pkg.scripts[name]).toMatch(/VITE_DISCOGS_KEY=/);
      expect(pkg.scripts[name]).toMatch(/VITE_DISCOGS_SECRET=/);
      expect(pkg.scripts[name]).toMatch(/vite build/);
    }
    expect(pkg.scripts.dev).not.toMatch(/VITE_DISCOGS_KEY=/);
    expect(pkg.scripts["dev-mock"]).not.toMatch(/VITE_DISCOGS_KEY=/);
  });

  it("builds the GitHub Pages app under /genre-box/ without the Discogs key or secret", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.github).toMatch(/VITE_DISCOGS_KEY=/);
    expect(pkg.scripts.github).toMatch(/VITE_DISCOGS_SECRET=/);
    expect(pkg.scripts.github).toMatch(/--base \/genre-box\//);
    expect(pkg.scripts.github).toMatch(/vite build/);
    expect(pkg.scripts["pages-deploy"] ?? "").not.toMatch(/wrangler|cloudflare/i);
  });

  it("raises the version on each GitHub Pages build and keeps that number in the repo", async () => {
    const workflow = await readFile(".github/workflows/pages.yml", "utf8");
    const bump = workflow.indexOf("bumpVersion");
    const build = workflow.indexOf("vite build");
    expect(bump).toBeGreaterThan(-1);
    expect(build).toBeGreaterThan(bump);
    expect(workflow).toMatch(/\[skip ci\]/);
    expect(workflow).toMatch(/git push/);
    expect(workflow).toMatch(/VITE_DISCOGS_KEY=/);
    expect(workflow).toMatch(/VITE_DISCOGS_SECRET=/);
  });

  it("does not ship a default library client ID", async () => {
    const source = await readFile("src/library/spotify/library.ts", "utf8");
    expect(source).not.toMatch(/DEFAULT_CLIENT_ID/);
    expect(source).toMatch(/storage\.getItem\(CLIENT_KEY\) \?\? ""/);
  });
});
