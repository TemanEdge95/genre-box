# Glass chrome, error scroll, and held-back excluded tracks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pin the Glass field, lighten Glass blur, quiet the fixed bars, scroll error alerts into view, give Liked Songs a Glass cover gradient, and hold back tracks that already live in an excluded playlist.

**Architecture:** Look changes stay in `src/ui/styles.css` plus a small error-scroll helper. Sort, Compare, and Move read playlists whose tags are excluded, mark matching tracks held, and skip those tracks on write. Confirm and retry repeat that read.

**Tech Stack:** React, TypeScript, Vite, Vitest, Material UI, CSS `backdrop-filter`.

## Global Constraints

- Glass app bar keeps only its bottom hairline. Glass bottom nav keeps only its top hairline.
- Every Glass surface uses `blur(12px)` with a translucent fill. Reduced transparency still turns blur off.
- The Glass graphite field is a fixed layer covering the full viewport, including safe areas, and stays put at the top and the bottom of a scroll.
- Plain page stays `#121212`. Plain Liked Songs cover stays `#014840`.
- Any `severity="error"` alert scrolls into view. Success notices do not scroll.
- Glass Liked Songs cover uses `linear-gradient(to top, ...)`.
- A track is held back when it is already in a playlist whose tags include an excluded tag, using `isPresent`.
- Sort skips only that track, with the locked English and Russian copy, and offers no Ask again.
- Compare and Move leave that track where it is, move the rest of the artist, and show a paginated held-back list on the artist card, five tracks at a time.
- Confirm and retry re-read Excluded genres and excluded playlists.
- Do not commit unless asked.

---

### Task 1: Glass chrome CSS

**Files:**
- Modify: `src/ui/styles.css`
- Test: `tests/ui/theme.test.tsx`

- [ ] Write failing CSS tests for bar edges, `blur(12px)`, fixed Glass field, and Liked cover gradient.
- [ ] Run `npx vitest run tests/ui/theme.test.tsx` and confirm RED.
- [ ] Update Glass CSS.
- [ ] Re-run the theme tests and confirm GREEN.

### Task 2: Error alerts scroll into view

**Files:**
- Create: `src/ui/scrollError.ts`
- Modify: `src/ui/App.tsx`, `src/ui/components/ResultView.tsx`, `src/ui/components/CompareResult.tsx`
- Test: `tests/ui/error-scroll.test.tsx`

- [ ] Write a failing test that an error alert calls `scrollIntoView`, and a success notice does not.
- [ ] Run the test and confirm RED.
- [ ] Scroll every error alert into view when it appears.
- [ ] Re-run and confirm GREEN.

### Task 3: Sort holds back tracks from excluded playlists

**Files:**
- Create: `src/compare/held.ts`
- Modify: `src/plan/build.ts`, `src/app/scan.ts`, `src/app/controller.ts`, `src/ui/components/PlanView.tsx`, `src/text/en.ts`, `src/text/ru.ts`
- Test: `tests/app/scan.test.ts`, `tests/ui/plan-view.test.tsx`, `tests/app/confirm-excluded.test.ts`

- [ ] Write failing tests: scan skips only the held track; skipped row uses the new copy and has no Ask again; confirm after a new exclusion still holds the track.
- [ ] Run those tests and confirm RED.
- [ ] Read excluded playlists, skip held tracks, and re-check on confirm/retry.
- [ ] Re-run and confirm GREEN.

### Task 4: Compare and Move hold back those tracks

**Files:**
- Modify: `src/compare/apply.ts`, `src/compare/find.ts`, `src/app/controller.ts`, `src/ui/components/CompareView.tsx`, `src/ui/components/MoveView.tsx`, `src/text/en.ts`, `src/text/ru.ts`
- Test: `tests/compare/apply.test.ts`, `tests/ui/compare-view.test.tsx`, `tests/ui/move-view.test.tsx`, `tests/app/controller.test.ts`

- [ ] Write failing tests: `movesFor` omits held tracks; artist cards list held-back tracks with pagination; confirm does not add or remove a held track.
- [ ] Run those tests and confirm RED.
- [ ] Filter held tracks from writes and show the paginated list.
- [ ] Re-run and confirm GREEN.

### Task 5: Full verification

- [ ] Run `npx vitest run`.
- [ ] Check Glass chrome, Liked cover, error scroll, Sort skip, and Compare/Move held lists in the mock app.
