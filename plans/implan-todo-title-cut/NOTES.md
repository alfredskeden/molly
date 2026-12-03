# Notes

## From the issue (#62, reproduced by the developer on the emulator)

- Molly 1.4.1, React Native 0.86.3, Molly Classic theme, Android 16 emulator, test Baby Buddy with made-up items.
- Editing "Try out car seats" to "Try out car seats at the store" showed **"Try out car seats at the"**; the saved note had the full text.
- After going back to the dashboard and opening To-do again, rows never edited were cut too: "Tvätta överdraget" → "Tvätta", "Åka och prova bilstolar" and "Åka och prova vagnar" → "Åka och prova".
- Force-stop and reopen: all rows in full again.
- Ruled out by the developer: line breaks (`\n`, `\r\n` wrap correctly), carriage returns, title length, the saved data.

## Code facts (read 2026-12-03, `develop` at `b9279d1`)

- `apps/molly/src/app/(main)/todo.tsx` `Row`: title line is `<View className="flex-row flex-wrap items-center gap-x-2">` holding `<Text className="shrink text-base font-extrabold …">{item.text}</Text>` and the "New" badge. Added with the first to-do list, `7414968` (#24); nothing else depends on it.
- `TodoView.tsx:49` title is `flex-1` and never cut.
- Only `Text` in the app with `shrink` inside a `flex-wrap` row. Other `shrink` texts (`DevelopmentCard.tsx:32`, `Picker.tsx:81`, `BottlePanel.tsx:38`, `SolidsPanel.tsx:43`) are fixed copy in non-wrapping rows; `LikelyPanel.tsx:144` and `Pager.tsx:68` are `numberOfLines={1}` on purpose.
- `ThemeSheet.tsx:74` and `development/parts.tsx:69` use the same wrapping row + badge/link shape, without `shrink`, holding short fixed text. Not touched.
- E2E: `e2e/tests/todo.spec.ts` already covers the New badge (lines 112–152); its `card(page, …)` helper finds a label's card.

## Cleanup sweep (planning)

No cleanup found: no code, flags, data, copy or tests are made obsolete by this fix.

## Decided

- 2026-12-03: the "New" badge sits to the right of the title (title `flex-1`, badge `shrink-0`, aligned with the first line), not inline in a wrapping row and not on the line below.
- 2026-12-03: no `numberOfLines` / ellipsis; the row shows the whole title.

## Open

Nothing yet.

## Findings during the work

### Before the fix (2026-12-03, emulator-5554, installed 1.4.1 release build)

- Signed in to the test Baby Buddy, list with made-up items. Back to the dashboard and To-do again, four times: on the fourth opening "Tvätta överdraget" showed as **"Tvätta"** and "Åka och prova bilstolar" as **"Åka och prova"** (no ellipsis, row one line high). Other rows full. Reproduced on the first try.

### After the fix (2026-12-03, emulator-5554, fresh `pnpm android:release` of the branch)

- The before-check's items were wiped by `pnpm e2e` (`resetTodo`), so the list was rebuilt in the app with made-up ASCII titles (`adb input text` can't type å/ä/ö): `Try out car seats`, `Wash the seat cover`, `Go and try strollers`, `Pick up parcel at the post office`, and a long one (`Try out car seats at the store before the weekend and compare prices`).
- Edit `Try out car seats` → `Try out car seats at the store`: row shows it in full.
- Back to the dashboard and To-do again, six times at font scale 1.0 and four at 1.3: every row in full each time (screenshots checked, not only accessibility labels, which carry the full text even when the row is cut).
- The long title wraps onto two lines (three at 1.3).
- New badge: made with Mark unread on the long and on a short item (the other parent's token isn't readable from the session, and the badge shows from the same `isNew` either way). It sits at the right of the title's first line, aligned with it, at 1.0 and 1.3; the title wraps beside it, not under it.
- Ticking the long item: struck through, still in full.
- `pnpm check` green. `pnpm e2e`: 278 passed, 1 failed (`instant-feeds.spec.ts:135` "a finished bottle saves the amount on its row"), which passes on its own (8/8 in that file): flaky in the full run, unrelated to this change. New Playwright tests in `todo.spec.ts` green (26/26).
- Not needed: the "If the fix isn't enough" fallbacks (`key={item.text}`, font-loading check).

### Cleanup sweep (wrap-up)

No cleanup found. The wrapping row was only in `Row`; `ThemeSheet.tsx:74` and `development/parts.tsx:69` keep their wrapping rows (short fixed text, no `shrink`), as decided in planning.
