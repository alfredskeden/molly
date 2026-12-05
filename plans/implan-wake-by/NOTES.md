# Notes: wake-by suggestion

## Verified in the code (develop @ 2658448)

- `sleepContext` (`packages/core/src/next-sleep.ts`): with a running timer it builds `before` (awake context at the nap's start), returns null if the running sleep is the night (`isNight`), then sets `anchor = max(start + usualNapLength(before.pastDays, before.slot, 45), now)`, `slot + 1`, the nap's minutes in `naps` and `earlier = shortNapsEarlier(...)`. The wake-by scan needs the same with any `anchor`.
- `predictSleep` clamps bedtime between `earliest` (usual bedtime − 60, only when the nap count ended the day) and `latest` (usual bedtime + `bedtimeWithin` 60, once `bedtimeLearned`). Only `latest` must be skipped for wake-by.
- `planFrom(context, skips, now)` chains naps to bedtime; never empty, always ends in bedtime. Skips apply only if tapped after `context.anchor`.
- The bedtime shown is the bedtime window's **start** (`ring.ts:184`, `clockText(sleep.start)`).
- `rhythm.bedtime` is minutes past midnight: the learned usual bedtime, or "Day ends" until learned (`day-rhythm.ts`).
- The forecast ages are 6 weeks–36 months (`sleepGuide` returns null outside).
- "Plan's bedtime" is computed in three places: `app/(main)/index.tsx:181` (`bedtimeOf`), `widget/model.ts:620`, `features/tomorrow/model.ts:86`.
- `ChildPrefs` (`packages/core/src/children.ts`) has opt-in booleans `vitaminDReminder`, `solids`; missing stored fields fall back to `defaultChildPrefs`. Child screen toggles live in `app/(main)/child/[id]/index.tsx` (Solid food `ToggleRow`).
- Live dashboard renders `WindowRow` above `Tiles` in `app/(main)/index.tsx` (~line 1340). The screen is ~1470 lines.
- `development/sources.ts` + `pnpm check:sources` is how the age guide tracks its sources.

## Decisions (from planning, 2026-12-05)

- Target bedtime: the usual bedtime (`rhythm.bedtime`) by default; optionally a fixed time in the setting.
- Minimum age 4 months (young babies' naps follow feeds and vary too much for a cycle estimate); up to 36 months.
- A cycle end counts for 5 min after it passes; never below one cycle.
- Placement: own line above the window row; tap expands detail in place.
- Cycle search range and age defaults: researched and sourced first (step 1), not picked from memory.
- Compare against the bedtime start without the late clamp; scan every 5-min step (bedtime is not monotonic in the wake).

## Sources

(Step 1 fills this in.)

## Cleanup sweep (planning)

- Remove: nothing. The feature adds a line; it replaces no behaviour.
- Refactor first (step 2): `planBedtime` replaces three copies of "last sleep if bedtime" (see above). The running branch of `sleepContext` split so the nap's end can be given. `predictSleep` late-clamp option.
- Spotted, not in scope: `app/(main)/index.tsx` is ~1470 lines; the new line goes in `features/wake-by/` to avoid growing it further.

## Open

- Cycle range, age defaults, minimum naps, tie band: step 1.
- Later (not this plan): the lock-screen notification; the same idea for the morning wake in the Tomorrow forecast.
