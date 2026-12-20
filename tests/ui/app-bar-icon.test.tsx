import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { appAssetPath } from "../../src/app/basePath";
import { AppBar } from "../../src/ui/components/AppBar";
import { testBrand } from "../support/brand";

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
});
