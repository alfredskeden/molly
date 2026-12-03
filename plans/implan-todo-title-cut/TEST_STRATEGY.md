# Test strategy: done when every box is ticked

Screen layout only, no core logic, so no unit tests (project rule: screens get Playwright, Android-only behaviour a manual emulator checklist). Gating: `pnpm check`, the new Playwright test, `pnpm e2e`, and the emulator checks below.

Emulator setup: `emulator-5554` (`molly` AVD; never a physical phone), signed in to the test Baby Buddy (`pnpm bb:up && pnpm bb:seed`, address `http://10.0.2.2:4778`), Molly Classic theme, made-up items only. Use a fresh build of the branch (`pnpm android:release`, `adb install -r …`).

## Definition of done (issue #62)

- [x] An edited title is shown in full in the list.
- [x] Going back to the dashboard and opening To-do again, every row still shows its whole title.
- [x] A title wider than the row wraps onto more lines instead of being cut.
- [x] The "New" badge sits to the right of the title's first line and doesn't cut or squeeze the title.
- [x] `pnpm check` passes; `pnpm e2e` passes (or only failures that fail the same on `develop`, noted in `NOTES.md`).

## Android emulator (the issue's scenarios)

Background: a To-do list with several plain one-line items, including `Try out car seats`, `Tvätta överdraget`, `Åka och prova bilstolar`, `Åka och prova vagnar`, plus one long title wider than the row.

- [x] **An edited title.** Open `Try out car seats`, Edit, change to `Try out car seats at the store`, Save: the row shows `Try out car seats at the store`.
- [x] **Coming back to the list.** Back to the dashboard, open To-do again; repeat three times: every row shows its whole title.
- [x] **A long title wraps.** The long item shows every word, on two or more lines, with the due line (if any) below it.
- [x] **New badge.** An item added by the other seeded parent (`parent_a` / `parent_b`) shows `New` at the right of its first line, with a long and with a short title.
- [x] **Font scale 1.3.** The three checks above again at font scale 1.3.
- [x] **Done items.** Tick a long item: it's struck through and still shown in full.

## Web (Playwright, `e2e/tests/todo.spec.ts`)

- [x] A title wider than the row is visible in full (exact text) and its box is taller than one line.
- [x] Another parent's item with a long title shows the full title and the New badge.
- [x] The existing to-do specs stay green.
