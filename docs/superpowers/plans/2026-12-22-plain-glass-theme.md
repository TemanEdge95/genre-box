# Plain and Glass Themes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the current Material dark look as Plain, and add an optional subtle Glass theme switched from Settings.

**Architecture:** A preference helper stores `plain` or `glass` under `genre-box.theme` and sets `data-theme` on the page root. Glass paint lives in CSS. Material palette tokens stay real colors.

**Tech Stack:** React, TypeScript, Material UI, Vitest, CSS.

## Global Constraints

- Plain is the current look and the default.
- Glass is optional and covers the whole app.
- Settings has a Plain / Glass choice.
- The choice is saved on this device under `genre-box.theme` and restored on the next visit.
- Disconnect and Clear all data do not clear the theme.
- The theme is not part of the memory export file.
- Glass stays Material dark: surfaces stay near `#121212`, text stays as it is, and teal stays the only accent.
- The page stays near `#121212`, with a quiet dark field and a soft teal glow so frosted panels have something to pick up.
- Cards, the app bar, the bottom nav, dialogs, and menus become translucent dark glass: modest blur, a thin light edge, and enough fill that text stays readable.
- Filled buttons stay solid teal. Outlined buttons, chips, and body text stay as they are.
- If the device asks for reduced transparency, Glass falls back to solid dark surfaces on the same quiet field.
- Material palette colors stay real colors. Glass fills use `background` and `backdrop-filter`, not palette tokens.
- Do not commit unless the user asks.

---

### Task 1: Theme preference

**Files:**
- Create: `src/preferences/theme.ts`
- Modify: `src/preferences/keys.ts`
- Test: `tests/preferences/theme.test.ts`

**Interfaces:**
- Produces: `ThemeName`, `readTheme()`, `saveTheme()`, `applyTheme()`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { applyTheme, readTheme, saveTheme } from "../../src/preferences/theme";

it("defaults to plain and restores glass", () => {
  const memory = storage();
  expect(readTheme(memory)).toBe("plain");
  saveTheme("glass", memory);
  expect(memory.getItem("genre-box.theme")).toBe("glass");
  expect(readTheme(memory)).toBe("glass");
});

it("treats an unknown value as plain", () => {
  expect(readTheme(storage({ "genre-box.theme": "neon" }))).toBe("plain");
});

it("falls back to plain when storage cannot be read", () => {
  const broken = { getItem() { throw new Error("blocked"); } } as unknown as Storage;
  expect(readTheme(broken)).toBe("plain");
});

it("sets data-theme on the page root", () => {
  applyTheme("glass");
  expect(document.documentElement.dataset.theme).toBe("glass");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/preferences/theme.test.ts`
Expected: FAIL because `src/preferences/theme.ts` is missing.

- [ ] **Step 3: Write minimal implementation**

Add `THEME_KEY = "genre-box.theme"` to `src/preferences/keys.ts`. Implement `readTheme`, `saveTheme`, and `applyTheme` with try/catch around storage.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/preferences/theme.test.ts`
Expected: PASS

---

### Task 2: Settings switch and startup

**Files:**
- Modify: `src/ui/App.tsx`
- Modify: `src/ui/components/Settings.tsx`
- Modify: `src/text/en.ts`
- Modify: `src/text/ru.ts`
- Modify: `tests/ui/locale.test.tsx`
- Test: `tests/ui/theme.test.tsx`

**Interfaces:**
- Consumes: `readTheme`, `saveTheme`, `applyTheme`

- [ ] **Step 1: Write the failing tests**

```tsx
it("starts on Plain", async () => {
  localStorage.removeItem("genre-box.theme");
  render(<App controller={controller} storageAvailable />);
  expect(document.documentElement.dataset.theme).toBe("plain");
});

it("switches to Glass from Settings and restores it", async () => {
  const view = within(render(<App controller={controller} storageAvailable />).container);
  fireEvent.click(await view.findByRole("button", { name: "Settings" }));
  fireEvent.mouseDown(view.getByRole("combobox", { name: "Theme" }));
  fireEvent.click(within(document.body).getByRole("option", { name: "Glass" }));
  expect(document.documentElement.dataset.theme).toBe("glass");
  expect(localStorage.getItem("genre-box.theme")).toBe("glass");
});
```

Also update the Settings heading list to include Theme after Language, and keep Language queries on the Language combobox.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/ui/theme.test.tsx tests/ui/locale.test.tsx`
Expected: FAIL because Theme is missing and `data-theme` is unset.

- [ ] **Step 3: Write minimal implementation**

Apply the saved theme in `App`. Add a Theme card in Settings with a Plain / Glass select. Add English and Russian labels.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/ui/theme.test.tsx tests/ui/locale.test.tsx`
Expected: PASS

---

### Task 3: Glass CSS

**Files:**
- Modify: `src/ui/styles.css`
- Test: `tests/ui/theme.test.tsx`

- [ ] **Step 1: Write the failing CSS test**

```ts
it("paints Glass panels with blur and a teal glow", async () => {
  const css = await import("node:fs").then((fs) => fs.readFileSync("src/ui/styles.css", "utf8"));
  expect(css).toMatch(/\[data-theme="glass"\][\s\S]*backdrop-filter:\s*blur/);
  expect(css).toMatch(/\[data-theme="glass"\][\s\S]*rgba\(3,\s*218,\s*198/);
  expect(css).toMatch(/prefers-reduced-transparency:\s*reduce/);
  expect(css).not.toMatch(/\[data-theme="glass"\][^{]*MuiButton-contained[^}]*backdrop-filter/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ui/theme.test.tsx`
Expected: FAIL because Glass CSS is missing.

- [ ] **Step 3: Write minimal CSS**

Add `[data-theme="glass"]` rules for the quiet field, frosted cards, app bar, bottom nav, dialogs, and menus, plus a reduced-transparency fallback.

- [ ] **Step 4: Run the full suite and check the app in the browser**

Run: `npm test`
Expected: PASS

Open Data and Settings, switch to Glass, confirm the frost and solid teal filled buttons, then switch back to Plain.
