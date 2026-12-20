import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TagChip } from "../../src/ui/components/TagChip";

describe("TagChip", () => {
  it("shows the tag with the shared tag look", () => {
    const view = within(render(<TagChip tag="#post_punk" />).container);
    const chip = view.getByText("#post_punk").closest(".tag-chip");
    expect(chip).toBeTruthy();
  });

  it("marks a chosen plan tag as pressed and leaves an unused one unpressed", () => {
    const view = within(
      render(
        <>
          <TagChip tag="#post_punk" selected onClick={() => {}} />
          <TagChip tag="#punk" onClick={() => {}} />
        </>,
      ).container,
    );
    expect(view.getByRole("button", { name: "#post_punk" }).getAttribute("aria-pressed")).toBe("true");
    expect(view.getByRole("button", { name: "#punk" }).getAttribute("aria-pressed")).toBe("false");
    expect(view.getByRole("button", { name: "#post_punk" }).className).toContain("is-selected");
  });

  it("lets an excluded tag be removed from the close control", () => {
    const removed: string[] = [];
    const view = within(
      render(<TagChip tag="#archive" removeLabel="Remove #archive" onRemove={() => removed.push("#archive")} />).container,
    );
    fireEvent.click(view.getByRole("button", { name: "Remove #archive" }));
    expect(removed).toEqual(["#archive"]);
  });

  it("keeps a saved data tag visible and idle", () => {
    const view = within(render(<TagChip tag="#darkwave" readOnly />).container);
    const chip = view.getByText("#darkwave").closest(".tag-chip");
    expect(chip?.className).toContain("is-readonly");
    expect(view.queryByRole("button", { name: "Remove #darkwave" })).toBeNull();
  });
});
