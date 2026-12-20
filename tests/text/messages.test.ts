import { describe, expect, it } from "vitest";
import { en } from "../../src/text/en";
import { ru } from "../../src/text/ru";

function shapeOf(value: unknown): unknown {
  if (typeof value === "function") return "function";
  if (Array.isArray(value)) return value.map(shapeOf);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shapeOf(entry)]));
  }
  return typeof value;
}

describe("message catalogs", () => {
  it("keeps the Russian catalog on the same keys as English", () => {
    expect(shapeOf(ru)).toEqual(shapeOf(en));
  });

  it("translates a visible English sentence", () => {
    expect(ru.settings.title).toBe("Настройки");
    expect(ru.actions.settings).toBe("Настройки");
    expect(en.settings.title).toBe("Settings");
  });
});
