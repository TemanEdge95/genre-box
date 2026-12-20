import { fireEvent, render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AppController } from "../../src/app/controller";
import { Settings } from "../../src/ui/components/Settings";

function settingsWith(fields: { id: string; label: string; value: string }[]) {
  const values = Object.fromEntries(fields.map((field) => [field.id, field.value]));
  const controller = {
    setup: {
      label: "Library",
      fields: fields.map(({ id, label }) => ({ id, label })),
      details: [],
      getValue: (id: string) => values[id] ?? "",
      setValue: (id: string, value: string) => {
        values[id] = value;
      },
      isConfigured: () => true,
    },
    genreSetups: [],
    exportMemory: async () => ({ version: 1 as const, artistTags: [], groupTags: [], trackTags: [] }),
  } as unknown as AppController;
  return within(render(<Settings controller={controller} account={null} locale="en" onLocale={() => {}} onDisconnect={() => {}} />).container);
}

describe("Settings API keys", () => {
  it("blurs a filled key until the user chooses to change it", () => {
    const view = settingsWith([{ id: "id", label: "Library client ID", value: "saved-client" }]);
    const field = view.getByLabelText("Library client ID") as HTMLInputElement;
    expect(field.type).toBe("password");
    expect(field.readOnly).toBe(true);
    expect(view.getByRole("button", { name: "Change" })).toBeTruthy();
  });

  it("lets the user edit a filled key after Change", () => {
    const view = settingsWith([{ id: "id", label: "Library client ID", value: "saved-client" }]);
    fireEvent.click(view.getByRole("button", { name: "Change" }));
    const field = view.getByLabelText("Library client ID") as HTMLInputElement;
    expect(field.readOnly).toBe(false);
    fireEvent.change(field, { target: { value: "next-client" } });
    expect(field.value).toBe("next-client");
  });

  it("leaves an empty key open for typing", () => {
    const view = settingsWith([{ id: "token", label: "Discogs personal access token", value: "" }]);
    const field = view.getByLabelText("Discogs personal access token") as HTMLInputElement;
    expect(field.readOnly).toBe(false);
    expect(view.queryByRole("button", { name: "Change" })).toBeNull();
    fireEvent.change(field, { target: { value: "new-token" } });
    expect(field.value).toBe("new-token");
  });
});
