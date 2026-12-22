import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResultView } from "../../src/ui/components/ResultView";

describe("ResultView", () => {
  it("paints a non-zero count in the accent and leaves zero plain", () => {
    const view = within(
      render(
        <ResultView
          result={{ created: [{ key: "k", tags: ["#post_punk"], playlistId: "p", name: "Post Punk" }], added: [{ playlistId: "p", trackIds: ["t1", "t2"] }], alreadyPresent: [], failed: [] }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(view.getByText("1").closest(".stat")?.className).toContain("is-hot");
    expect(view.getByText("2").closest(".stat")?.className).toContain("is-hot");
    expect(view.getAllByText("0").every((node) => !node.closest(".stat")?.className.includes("is-hot"))).toBe(true);
  });

  it("keeps the icon labels on one line", async () => {
    const view = within(
      render(
        <ResultView
          result={{ created: [], added: [], alreadyPresent: [], failed: [] }}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(view.getByText("Created").classList.contains("stat-caption")).toBe(true);
    expect(view.getByText("Added").classList.contains("stat-caption")).toBe(true);
    expect(view.getByText("Failed").classList.contains("stat-caption")).toBe(true);
    const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
    expect(css).toMatch(/\.stat-caption\.MuiTypography-root\s*\{[^}]*-webkit-line-clamp:\s*1/s);
    expect(css).toMatch(/\.stat-caption\.MuiTypography-root\s*\{[^}]*overflow:\s*hidden/s);
  });

  it("offers Continue when some sort steps are unfinished, and keeps it disabled while the quota is used up", () => {
    const unfinished = {
      created: [{ key: "#post_punk", tags: ["#post_punk"], playlistId: "p", name: "Post Punk" }],
      added: [],
      alreadyPresent: [],
      failed: [],
      parts: [
        { id: "create:#post_punk", action: "create" as const, status: "done" as const, key: "#post_punk", trackIds: ["t1"] },
        { id: "create:#hip_hop", action: "create" as const, status: "failed" as const, key: "#hip_hop", trackIds: ["t2"], message: "quota" },
      ],
      stopped: { reason: "quota" as const, message: "quota" },
    };
    const open = within(
      render(
        <ResultView
          result={unfinished}
          onRetry={async () => {}}
        />,
      ).container,
    );
    expect(open.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(open.getByText("1 of 2 steps finished.")).toBeTruthy();

    const blocked = within(
      render(
        <ResultView
          result={unfinished}
          onRetry={async () => {}}
          continueDisabled
        />,
      ).container,
    );
    expect(blocked.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
  });
});
