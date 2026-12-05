# Definition of Done

Method as in `CLAUDE.md`: core and model rules TDD in Vitest (Given / When / Then, zero → one → many, then boundaries and errors); screens through Playwright against the web image; looks and Android by hand on emulator-5554 (release APK), never on the developer's phone. No `packages/api` test: nothing new is fetched or written. Fixtures are made up (8 months, usual bedtime 19:00, naps around 35/70/105 min), never real logs.

## Sources (step 1)

- [ ] `NOTES.md` "Sources" lists each source for cycle length by age (URL, claim, age range), and every number in `CYCLE_TUNING` traces to one (or is marked as Molly's own choice, e.g. the tie band).
- [ ] The premise (waking near a cycle end is gentler) is backed by a source, or the developer has decided how to go on without one.

## Refactor holds (step 2)

- [ ] Every existing core test (`next-sleep`, `day-plan`, `tomorrow`, `shown-plan`, `nap-reminder`, `ring`, `likely-detail`, `needs`) and the app's `widget`, `notification` and `tomorrow` model tests pass unchanged.
- [ ] `pnpm replay:fixtures` scores are identical before and after.
- [ ] "The plan's bedtime" is computed in one place (`planBedtime`); the three old copies are gone.
- [ ] The shown plan still clamps bedtime at the usual bedtime + 60 min; only the wake-by path turns it off.

## Sleep cycle (`packages/core/src/sleep-cycle.test.ts`)

- [ ] No naps, or fewer than the minimum → the age default, source `age`.
- [ ] Naps clustered at 1×, 2×, 3× of a length (with a few minutes of noise) → that length, source `learned`, with the nap count.
- [ ] Naps that fit a length and its half equally → the longer one.
- [ ] Sleeps under 15 min don't count.
- [ ] The result never leaves the search range; the age default changes at the band edges.

## Wake-by (`packages/core/src/wake-by.test.ts`)

One test per issue scenario the core can show, plus boundaries:

- [ ] No running timer, the night sleep, under 4 months, from 36 months or no birth date → nothing.
- [ ] Nap from 13:00, cycle 35, latest wake 14:50 → wake 14:45 (3 cycles), keeps the target.
- [ ] Latest wake between two cycle ends → the earlier end, never a time mid-cycle.
- [ ] A cycle end 5 min ago still counts; 6 min ago doesn't.
- [ ] No cycle end fits → `late`, with the bedtime if woken now and the minutes past the target.
- [ ] A nap past its usual length reports the real (unclamped) lateness, also beyond +60 min.
- [ ] A case where waking earlier adds a nap and pushes bedtime later is handled by the full scan (the latest fitting wake is found, not the first).
- [ ] A fixed bedtime to keep wins over the usual bedtime.
- [ ] Today's skips change the result the same way they change the shown plan.
- [ ] Never a suggested wake below one cycle.

## Setting (core + app tests)

- [ ] A child whose stored prefs predate the feature reads as off, bedtime to keep = usual.
- [ ] Turning it on and setting a fixed time is saved per child and per phone; signing out drops it.

## Texts (`apps/molly/src/features/wake-by/model.test.ts`)

- [ ] Wake: `Wake around 14:45 · keeps bedtime 19:00`; late: `Bedtime likely 19:25 · 25 min later`.
- [ ] Detail: learned (`Cycle about 35 min, from 12 naps`) or age-based (`… based on age (5 months)`), plus `Estimate · not medical advice`.
- [ ] A spoken label for screen readers says the same in full words.

## Web flows (`e2e/tests/wake-by.spec.ts`, `pnpm e2e`)

- [ ] Setting off (default): a running nap shows no wake line.
- [ ] Setting on, no sleep running: no line; start a nap: the line appears above the window row.
- [ ] The running sleep is the night: no line.
- [ ] Tapping the line shows the detail; tapping again hides it.
- [ ] The setting's "Bedtime to keep" fixed time changes the line's bedtime.
- [ ] No request leaves because of the line or the setting (nothing new is written to Baby Buddy).
- [ ] Accessibility spec stays green with the line shown and expanded.

## Whole repo

- [ ] `pnpm check` green (boundaries, typecheck, lint, all Vitest, web-bundle check).
- [ ] `pnpm e2e` green.

## Manual (emulator-5554, release APK)

- [ ] The line's look in every theme, light and dark, at large font size; it doesn't push the tiles off screen.
- [ ] The child-screen rows look like the other toggles; the stepper works.
- [ ] The replay's learned cycle on real logs looks plausible (noted in `NOTES.md`, no personal data).

## Docs

- [ ] `CLAUDE.md` Architecture bullet, `plans/README.md` row, issue #64 rewritten with the agreed spec in Gherkin.
