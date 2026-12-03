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

(Record the before/after emulator results here.)
