import { describe, expect, it } from "vitest";
import { mockBrand } from "../../../src/library/mock/brand";

describe("mockBrand", () => {
  it("draws a globe instead of a square", () => {
    expect(mockBrand.iconPath).not.toContain("M4 4h16v16H4z");
    expect(mockBrand.iconPath).toContain("M11.99 2C6.47 2 2 6.48 2 12");
  });
});
