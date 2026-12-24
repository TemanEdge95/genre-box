import { cleanup, render } from "@testing-library/react";
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { appAssetPath } from "../../src/app/basePath";
import { applyTheme } from "../../src/preferences/theme";
import { AppBar } from "../../src/ui/components/AppBar";
import { testBrand } from "../support/brand";

afterEach(() => {
  cleanup();
  applyTheme("plain");
});

describe("App bar icon", () => {
  it("loads the brand mark from the app folder", () => {
    const { container } = render(
      <AppBar
        accountLine={null}
        brand={testBrand}
        showNav={false}
        settingsOpen={false}
        showSettings={false}
        onSettings={() => {}}
        onMainPage={() => {}}
      />,
    );
    const mark = container.querySelector(".brand-mark");
    expect(mark?.getAttribute("src")).toBe(appAssetPath("icon.svg", import.meta.env.BASE_URL));
  });

  it("uses the Glass brand mark when Glass is selected", () => {
    expect(existsSync("public/icon-glass.svg")).toBe(true);
    applyTheme("glass");
    const { container } = render(
      <AppBar
        accountLine={null}
        brand={testBrand}
        showNav={false}
        settingsOpen={false}
        showSettings={false}
        onSettings={() => {}}
        onMainPage={() => {}}
      />,
    );
    const mark = container.querySelector(".brand-mark");
    expect(mark?.getAttribute("src")).toBe(appAssetPath("icon-glass.svg", import.meta.env.BASE_URL));
  });

  it("keeps the previous album-and-tag mark on the Glass icon with a glass highlight and teal rim", async () => {
    const plain = await import("node:fs").then((fs) => fs.readFileSync("public/icon.svg", "utf8"));
    const glass = await import("node:fs").then((fs) => fs.readFileSync("public/icon-glass.svg", "utf8"));
    expect(plain).toContain('fill="#03DAC6"');
    expect(glass).toContain('fill="#03DAC6"');
    expect(glass).not.toContain('fill="#0a3f3c"');
    expect(glass).not.toContain('fill="#0f766e"');
    expect(glass).toContain('fill="#000000"');
    expect(glass).toMatch(/linearGradient[^>]*id="rim"/);
    expect(glass).toMatch(/#5eead4/);
    expect(glass).toMatch(/fill="#ffffff"[^>]*fill-opacity="0\.10"/);
  });
});
