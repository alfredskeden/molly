# To-do titles shown in full in the list

GitHub issue #62. Verified facts and decisions are in [`NOTES.md`](NOTES.md), the Definition of Done in [`TEST_STRATEGY.md`](TEST_STRATEGY.md). Work on branch `plan/issue-62-todo-title-cut` (cut from `develop`), PR with `gh pr create --base develop`.

## Outcome

On Android the To-do list sometimes drops the last word or words of an item's title: no ellipsis, no second line. It doesn't depend on the title's length, it gets worse after an edit or after leaving and reopening the list, and a force-stop clears it. The opened item (`TodoView`) and Baby Buddy always have the full text, so only the list row is wrong.

After the fix, every row shows its whole title, wrapping onto more lines when it doesn't fit on one, on Android and the web, after edits and after reopening the list.

## Cause (likely, not confirmed)

`Row` in `apps/molly/src/app/(main)/todo.tsx` (around line 253) puts the title in a `flex-row flex-wrap` `View` next to the "New" badge, and gives the title `Text` the `shrink` class. In a wrapping row, Yoga sizes each child from its own measured width, so the text's box width comes from a text measurement. On Android's new architecture that measurement looks reused or stale when rows remount or the text changes. The text is then laid out in a box narrower than it needs, and the words that don't fit fall onto a line the row has no height for. `TodoView` gives its title `flex-1` (the width comes from the parent, not the text) and is never cut.

## Decision: the title takes the row's width, the badge sits at its right

The title's width must come from the row, never from measuring the text. The row becomes `flex-row items-start gap-2`: the title `Text` is `flex-1` (no `shrink`, no wrapping row), and the "New" badge, when there is one, sits after it with `shrink-0`, next to the title's first line. A long title wraps under itself; the badge never shrinks or moves to a line of its own.

```
( )  Try out car seats at the    [New]
     store
     Tomorrow 10:00
```

## Steps

1. [ ] **Reproduce before the fix** on the emulator (`emulator-5554`, see `TEST_STRATEGY.md` for setup), on a debug or release build of the current `develop`: the issue's steps 1–3 with made-up items. Note in `NOTES.md` which rows were cut. If it won't reproduce after a few tries, note that and go on; the fix is decided by the cause above, and the after-checks still have to pass.
2. [ ] **Fix the row layout** in `Row` (`todo.tsx`): replace the `flex-row flex-wrap` title line with `flex-row items-start gap-2`; the title `Text` gets `flex-1` instead of `shrink` (keep `text-base font-extrabold` and the done styles); the "New" badge `View` gets `shrink-0` and stays after the title. Nudge the badge's vertical position (e.g. a small top margin) so it lines up with the first line of text; check it at font scale 1.0 and 1.3. The accessibility labels don't change.
3. [ ] **Playwright web check** in `e2e/tests/todo.spec.ts`: an item with a title wider than the row (made-up, e.g. `Try out car seats at the store before the weekend and compare prices`) is shown in full (`getByText` with the exact text is visible) and its title box is taller than one line. An item from the other parent with a long title shows both the full title and the New badge.
4. [ ] **After the fix on the emulator**: repeat the issue's steps 1–3, and the checks in `TEST_STRATEGY.md`. If any row is still cut, stop and record what you saw in `NOTES.md` before trying anything else (see "If the fix isn't enough" below).
5. [ ] **`pnpm check`** green; `pnpm e2e` green (or only failures that fail the same on `develop`, noted in `NOTES.md`).
6. [ ] **Wrap-up**: run the `implan-cleanup` sweep on the diff; `plans/README.md` row marked Done; rewrite issue #62 in Gherkin with what was found and fixed.

## If the fix isn't enough

If a row is still cut with the title as `flex-1`, the stale measurement isn't only the wrapping row's. Try, one at a time, recording each result in `NOTES.md`: `key={item.text}` on the title `Text` (a new native view whenever the text changes); then check whether the cut matches the Nunito font loading late (rows measured with the fallback font: compare a cold start with the font already cached). Don't add `numberOfLines` or an ellipsis: the outcome is the whole title.

## Out of scope

- Other `shrink` texts in the app (`DevelopmentCard`, `Picker`, `BottlePanel`, `SolidsPanel`, `LikelyPanel`, `Pager`): fixed app wording in rows that don't wrap, or one line on purpose. Not affected by this bug pattern (`NOTES.md`).
- `TodoView` and the to-do sheet: they already show the full text.
- iOS: the app ships for Android and the web only.
