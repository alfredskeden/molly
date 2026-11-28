# Definition of Done

Method as in `CLAUDE.md`: core and model rules TDD in Vitest (Given / When / Then, zero → one → many, then boundaries); screens through Playwright against the web image; looks and Android-only behaviour by hand on emulator-5554 (release APK). No `packages/api` test: nothing new is fetched or written. Fixtures are made up (8 months, usual wake 06:45, usual bedtime 19:00, two naps), never real logs.

## Refactor holds (step 1)

- [ ] Every existing `next-sleep`, `day-plan`, `likely-detail`, `ring`, `shown-plan`, `nap-reminder` and `needs` test passes unchanged after `historyAt` / `planFrom` are extracted.
- [ ] `pnpm replay:fixtures` scores are identical before and after the refactor.

## The assumed wake (`packages/core/src/tomorrow.test.ts`)

- [ ] Learned wake → the usual wake after the night's start, source `usual`.
- [ ] Not learned (fewer than 3 days, or under 3 months) → Day starts, source `dayStarts`.
- [ ] At 02:00 the wake is the same calendar day's; at 22:00 the next day's.
- [ ] Usual wake already passed while still asleep → the next quarter hour after now, no source.
- [ ] Baby already up in the early morning (no timer, last sleep ended in the morning range, ring still night) → that real wake, source `awake`; a night waking before the range, or a sleep running again, doesn't count.
- [ ] Once the day starts from that wake, today's plan has the same naps and bedtime the forecast showed.
- [ ] Off-range is false inside the morning-wake range, true one minute outside either edge.

## Tomorrow's plan (`packages/core/src/tomorrow.test.ts`)

- [ ] From the usual wake with two usual naps: nap, nap, bedtime, in order, none skipped.
- [ ] Each window has the same width `dayPlan` gives the same slot from the same wake.
- [ ] A later wake moves every window, not only the first.
- [ ] A wake late enough to reach the usual bedtime after one nap gives nap, bedtime.
- [ ] Today's skips and today's short naps don't change tomorrow's plan.
- [ ] The day just ended is part of the history, at 22:00 and at 02:00 alike.
- [ ] No birth date, under 6 weeks or 36 months and older at the wake → no plan.

## Ring and detail helpers (core tests)

- [ ] The forecast's ghosts are all faint and labelled with clock times; today's ghosts are unchanged.
- [ ] A forecast sleep's detail gives today's same sleep in the "yesterday" row and "usually" from the past days; `when` counts from now.
- [ ] The forecast centre says Forecast, the assumed wake and the naps/bedtime summary.

## Forecast model (`apps/molly/src/features/tomorrow/model.test.ts`)

- [ ] Offered only on a live night with a plan: not on a live day, not without a band.
- [ ] Stepping ±15 moves the wake and the plan; opening again starts from the default.
- [ ] Pill and title are "Tomorrow" at 22:00 and 02:00, "Today" when the baby is up in the morning (and after stepping from that wake); the date line names the forecast day; the detail's past-day row reads "Today" / "Yesterday" to match.
- [ ] Off-range flag set and cleared as the wake crosses the range.

## Web flows (`e2e/tests/tomorrow.spec.ts`, `pnpm e2e`)

One test per scenario of issue #54 the web can show:

- [ ] The Tomorrow button is on the live night, and not before bedtime, on a past ring or for a 4-week-old.
- [ ] Opening shows nap 1, nap 2 and bedtime, "Assuming wake at 06:45 (usual)" and the estimate disclaimer.
- [ ] With fewer than 3 days of wakes and Day starts 07:00: "Assuming wake at 07:00 (Day starts)".
- [ ] A skip today doesn't remove a nap tomorrow.
- [ ] Night sleep stopped at 06:05, clock 06:30 (still night): the pill reads "Today", and the forecast says "Assuming wake at 06:05 (awake)", no stepping needed.
- [ ] +15 three times: "Assuming wake at 07:30" and every window moved; late enough: nap 1 and bedtime only; the off-range line appears outside the range.
- [ ] Closing and opening again: back to 06:45.
- [ ] Tapping nap 2 opens its detail without bell, Start sleep, Skip or Why.
- [ ] `‹` (named after the live night) returns to the live night.
- [ ] Moving the clock past a logged morning wake: today's real plan, no forecast.
- [ ] No POST, PATCH or DELETE leaves while the forecast is open.
- [ ] Accessibility spec stays green with the forecast open (labels on the steppers and the pill).

## Manual (emulator-5554, release APK)

- [ ] Android back: closes an open detail first, then returns to the live night, then leaves the app as before.
- [ ] A minute in another app with the forecast open: back on the live night.
- [ ] The forecast ring reads as a forecast, not logged sleep, in light, dark and one patterned theme; the steppers fit at the largest font size.
- [ ] Widgets and the lock-screen notification are unchanged while the forecast is open.

## Clean

- [ ] Docs updated: `CLAUDE.md` "Next-sleep prediction", doc comments of `dayPlan`, `planFrom`, `historyAt`, `likelyDetail`, `ringGhosts`, `plans/README.md`.
- [ ] Wrap-up cleanup sweep run over the diff; findings applied or reported.
- [ ] `pnpm check` and `pnpm e2e` green (or a failure shown to fail the same on `develop`).
