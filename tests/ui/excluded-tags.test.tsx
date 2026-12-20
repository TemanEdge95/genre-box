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
    const empty = view.getByText("No tags excluded.");
    expect(empty.closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("img", { name: "An open empty record crate" }).closest(".empty-list")).toBeTruthy();
    expect(view.getByRole("heading", { name: "Excluded tags" }).closest(".MuiCard-root")).toBeTruthy();
    expect(empty.closest(".MuiCard-root")).toBeNull();
    expect(view.getByLabelText("Add a tag")).toBeTruthy();
  });

  it("hides the empty crate after a tag is added", () => {
    const view = within(render(<ExcludedTags storage={storage()} />).container);
    fireEvent.change(view.getByLabelText("Add a tag"), { target: { value: "#archive" } });
    fireEvent.click(view.getByRole("button", { name: "Add tag" }));
    expect(view.getByRole("button", { name: "Remove #archive" })).toBeTruthy();
    expect(view.queryByText("No tags excluded.")).toBeNull();
    expect(view.queryByRole("img", { name: "An open empty record crate" })).toBeNull();
  });
});
