import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExcludedTags } from "../../src/ui/components/ExcludedTags";

function storage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("ExcludedTags", () => {
  it("shows the empty crate outside the card when no tags are excluded", () => {
    const view = within(render(<ExcludedTags storage={storage()} />).container);
    const empty = view.getByText("No genres excluded.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Excluded genres" }).closest(".MuiCard-root")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.getByLabelText("Genre name")).toBeTruthy();
  });

  it("hides the empty crate after a tag is added", () => {
    const view = within(render(<ExcludedTags storage={storage()} />).container);
    fireEvent.change(view.getByLabelText("Genre name"), { target: { value: "#archive" } });
    const add = view.getByRole("button", { name: "Add", exact: true });
    expect(add.querySelector("[data-symbol='add']")).toBeTruthy();
    fireEvent.click(add);
    expect(view.getByRole("button", { name: "Remove #archive" })).toBeTruthy();
    expect(view.queryByText("No genres excluded.")).toBeNull();
    expect(view.queryByRole("img", { name: "An open empty record crate" })).toBeNull();
  });

  it("keeps the Add button in a row with the tag field", async () => {
    const view = within(render(<ExcludedTags storage={storage()} />).container);
    const field = view.getByLabelText("Genre name");
    const add = view.getByRole("button", { name: "Add", exact: true });
    expect(field.closest(".add-tag")).toBe(add.closest(".add-tag"));
    expect(add.closest(".add-tag")?.classList.contains("is-inline")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.add-tag\.is-inline\s*\{[^}]*flex-wrap:\s*nowrap/s);
  });
});
