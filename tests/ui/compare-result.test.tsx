import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompareResultView } from "../../src/ui/components/CompareResult";
import { ResultView } from "../../src/ui/components/ResultView";

describe("result screens", () => {
  it("uses the same stats grid for sort and compare results", () => {
    const sort = within(
      render(
        <ResultView
          result={{ created: [], added: [{ playlistId: "p", trackIds: ["t1"] }], alreadyPresent: [], failed: [] }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    const compare = within(
      render(
        <CompareResultView
          result={{ added: [{ playlistId: "p", trackIds: ["t1"] }], removed: [{ playlistId: "q", trackIds: ["t2"] }], failed: [] }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(sort.getByText("Added").closest(".stats")?.classList.contains("is-compare")).toBe(false);
    expect(compare.getByText("Added").closest(".stats")?.classList.contains("is-compare")).toBe(false);
    expect(compare.getByText("Removed").closest(".stat")?.className).toContain("is-hot");
    expect(sort.getByRole("heading", { name: "Result" }).closest(".MuiCard-root")?.classList.contains("MuiPaper-outlined")).toBe(false);
    expect(compare.getByRole("heading", { name: "Result" }).closest(".MuiCard-root")?.classList.contains("MuiPaper-outlined")).toBe(false);
  });

  it("outlines result tiles like a Data artist card and keeps two columns", async () => {
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.stat\s*\{[^}]*background:\s*transparent/s);
    expect(css).toMatch(/\.stat\s*\{[^}]*border:\s*1px solid/s);
    expect(css).not.toMatch(/\.stat\s*\{[^}]*background:\s*var\(--surface-inset\)/s);
    expect(css).toMatch(/\.stats\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
    expect(css).not.toMatch(/@media \(min-width: 640px\)\s*\{\s*\.stats/s);
  });

  it("keeps compare result labels on one line", async () => {
    const compare = within(
      render(
        <CompareResultView
          result={{ added: [], removed: [], failed: [] }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(compare.getByText("Added").classList.contains("stat-caption")).toBe(true);
    expect(compare.getByText("Removed").classList.contains("stat-caption")).toBe(true);
    expect(compare.getByText("Failed").classList.contains("stat-caption")).toBe(true);
  });

  it("offers Continue when some compare steps are unfinished", () => {
    const compare = within(
      render(
        <CompareResultView
          result={{
            added: [{ playlistId: "post", trackIds: ["t2"] }],
            removed: [{ playlistId: "rock", trackIds: ["t1", "t2"] }],
            failed: [],
            parts: [
              { id: "ada:add", action: "add", status: "done", artistId: "ada", playlistId: "post", trackIds: ["t2"] },
              { id: "bea:add", action: "add", status: "pending", artistId: "bea", playlistId: "post", trackIds: ["b1"] },
            ],
            stopped: { reason: "quota", message: "quota" },
          }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(compare.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(compare.getByText("1 of 2 steps finished.")).toBeTruthy();
  });
});
