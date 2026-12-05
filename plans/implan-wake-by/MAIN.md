# Wake-by suggestion for a running nap

GitHub issue #64. Builds on `plans/implan-day-plan/` (`dayPlan`, `planFrom`), `plans/implan-plan-while-asleep/` (the plan while a nap runs), `plans/implan-day-night/` (`DayRhythm`) and `plans/implan-tomorrow-peek/` (the `planFrom` / `historyAt` split). Verified facts, decisions and open questions are in [`NOTES.md`](NOTES.md), the picture in [`MENTAL_MODEL.md`](MENTAL_MODEL.md), the Definition of Done in [`TEST_STRATEGY.md`](TEST_STRATEGY.md). Work on a branch cut from `develop`, PR with `gh pr create --base develop`.

## Outcome

While a nap runs, a parent who turned on **Suggest wake time** for that child sees one line above the window row:

> ⏰ Wake around 14:45 · keeps bedtime 19:00

It is the latest **cycle end** (nap start + k × the child's sleep cycle) at which waking still keeps the bedtime the parent wants. If no cycle end fits any more, the line says so instead: "Bedtime likely 19:25 (25 min later)". It never suggests a wake in the middle of a cycle or one that cuts the nap below one cycle. Tapping the line shows, in place, where the numbers come from (cycle learned from N naps or based on age, which bedtime is kept) and that it is an estimate, not medical advice.

Web and Android. Not in the widgets, the lock-screen notification, nap reminders, the Tomorrow forecast or during the night sleep. Nothing is stored in Baby Buddy; the setting is per device and per child, like the other `ChildPrefs`.

## Decisions

| Question | Decision |
| --- | --- |
| Who sees it | A child with the setting on (off by default), aged **4 months up to 36 months** at the nap's start, while a sleep timer runs that is a nap (`sleepContext` is non-null: not the night). |
| Bedtime to keep (target) | The child's usual bedtime, `rhythm.bedtime` (the learned one, or "Day ends" until learned). Optionally a fixed clock time stored in the setting, which then wins. Placed on the running nap's day (`minutesPast(now, 0, …)`, as `sleepContext` places `bedtime`). |
| Which bedtime is compared | The plan's bedtime start (what the ring and window row show, `ring.ts` uses `clockText(sleep.start)`), computed **without the late clamp** (`bedtimeWithin` after the usual bedtime). Otherwise every long nap looks fine. The early clamp (nap count) and `earlierBedtime` stay. Today's skips apply, as in the shown plan. |
| Latest wake (`limit`) | Try nap ends on the 5-min clock grid from now (first step: the next 5-min mark, never before now). For each, build the context as if the nap ended then, chain the day with `planFrom`, and keep the **latest** end whose bedtime start is at or before the target. Every step is tried: an earlier wake can add a nap, so bedtime is not monotonic in the wake. Stop at the target itself (a nap can't end after bedtime). |
| Suggested wake | The latest cycle end `start + k·c` (k ≥ 1) with `cycleEnd ≤ limit` and `cycleEnd + 5 min ≥ now` (a cycle end counts for 5 min after it passes: the light phase is a few minutes, and the estimate is rough). Shown to the minute. |
| No cycle end fits | Shown as "late": the bedtime if woken at the next 5-min mark (unclamped) and how many minutes after the target that is. Also when the nap hasn't reached one cycle and even one cycle overshoots. |
| Cycle length `c` | Learned from the last 14 days' naps of 15 min or more (`historyAt(...).pastDays`), else an age default. Search range, defaults and minimum nap count come from step 1's research; until then nothing is fixed. Method in Design. |
| Where | Its own line above `WindowRow` in the dashboard's live view (`app/(main)/index.tsx`, the `<>` branch with `WindowRow`), only while a nap runs. Tap toggles two caption lines underneath (source and disclaimer); no sheet. |
| Setting | Child screen (`app/(main)/child/[id]/index.tsx`), a `ToggleRow` "Suggest wake time" in the panel with Solid food. When on, a row "Bedtime to keep": `Usual (19:00)` or a fixed time, with the same ±15 min `StepperRow` the nap window uses. |

## Design

### Core: plan from any wake of the running nap

Today `sleepContext` decides the running nap's end itself (`max(usual length, now)`). Split it so a caller can say when the nap ends:

- **`next-sleep.ts`**: the running branch of `sleepContext` becomes an exported helper, e.g. `napEndingAt(sleeps, running, birthDate, rhythm, now, wakeAt, tuning, planTuning): SleepContext | null`: the `before` context, the night check, then `anchor: wakeAt`, `slot + 1`, the nap's length in `naps`, `earlier` from `shortNapsEarlier`. `sleepContext` calls it with `wakeAt = max(usualEnd, now)`; behaviour unchanged. It needs `before.slot` and `pastDays` to compute `usualEnd`, so expect a small inner split (`beforeNap` returning `{ before, start }`); implementer's call.
- **Late clamp off**: `predictSleep` takes an option (e.g. `{ clampLate = true }`) that skips the `latest` bound; `planFrom` passes it through. Default unchanged.
- **`planBedtime(plan)`** in core (the last sleep if it is bedtime, else null) replaces the three copies: `bedtimeOf` in `app/(main)/index.tsx:181`, `widget/model.ts:620`, `features/tomorrow/model.ts:86`.

### Core: new modules

- **`sleep-cycle.ts`**
  ```ts
  export type SleepCycle = { minutes: number; source: 'learned' | 'age'; naps: number };
  /** The child's likely sleep cycle from past naps (≥ 15 min), else the age default. */
  export function sleepCycle(pastDays: PastDay[], birthDate: string, at: Date, tuning?: CycleTuning): SleepCycle;
  ```
  Method: for each whole minute `c` in the search range, score how well the naps sit on whole multiples of `c` (mean of `distance to nearest k·c / c`, k ≥ 1). Smaller `c` always fits as well as its multiples (a 30-min cycle fits 60/120/180 perfectly), so among scores within a small tie band of the best, take the **longest** `c`. Under the minimum nap count, the age default. The tuning (range, defaults, tie band, minimum naps) lives in a `CYCLE_TUNING` constant like `NEXT_SLEEP_TUNING`, with its sources in a comment.
- **`wake-by.ts`**
  ```ts
  export type WakeBy =
    | { kind: 'wake'; at: Date; cycles: number; bedtime: Date; target: Date; cycle: SleepCycle }
    | { kind: 'late'; bedtime: Date; target: Date; later: number; cycle: SleepCycle };
  /** The suggestion for the running nap, or null when it doesn't apply (see Decisions). */
  export function wakeBy(sleeps, running, birthDate, rhythm, skips, target: string | null, now, tuning?): WakeBy | null;
  ```
  `target` null means the usual bedtime. Null with no running timer, the night, under 4 months or from 36 months, no birth date, or no context.

### App

- **`ChildPrefs`** (`packages/core/src/children.ts`): `suggestWake: boolean` (default false) and `keepBedtime: string | null` (`HH:MM`, null = usual). Read through `use-children.ts`.
- **`features/wake-by/model.ts`** (pure, unit-tested): from a `WakeBy` gives the line (`Wake around 14:45 · keeps bedtime 19:00` / `Bedtime likely 19:25 · 25 min later`), the detail lines (`Cycle about 35 min, from 12 naps` or `Cycle about 45 min, based on age (5 months)`; `Estimate · not medical advice`) and the spoken label.
- **`features/wake-by/WakeByLine.tsx`**: the line and its in-place detail. Theme classes (`text-sleep-…`, `Text` from `@/components/ui`), no raw colours. Check whether other dashboard lines are themed in `theme/copy.ts`; follow that pattern if so.
- **Dashboard**: compute `wakeBy(...)` next to `plan` (same `rhythm`, `skips`, `sleepRunning`) when the child's `suggestWake` is on; render the line above `WindowRow` on the live view.

## Steps

TDD in `packages/core` and `features/wake-by/model.ts` (Vitest, Given / When / Then, zero → one → many, then boundaries and errors). Fixtures are made up (e.g. 8 months, usual bedtime 19:00, naps around 35/70/105 min), never real logs. Rules work for any child: nothing tuned to one baby.

- [x] **1. Research the cycle numbers.** Find sourced figures for infant and toddler sleep-cycle length by age (peer-reviewed or paediatric bodies; note what is measured in naps vs night). Record each source (URL, what it says, age) in `NOTES.md` under "Sources", then fix in `NOTES.md`: search range, age defaults (per band if the sources support it), minimum naps to learn, tie band. If the sources don't support a cycle-end suggestion at all, stop and raise it with the developer before step 3.
- [x] **2. Refactor first, no behaviour change.**
  - `planBedtime` in core; replace the three copies.
  - Split the running branch of `sleepContext` into the exported nap-end helper (Design). Whole core suite green, unchanged.
  - `predictSleep` / `planFrom` option to skip the late clamp; default unchanged.
- [x] **3. `sleepCycle`** (RED one at a time): no naps → age default, `source: 'age'`; fewer than the minimum → age default; naps at 35/70/105 (with a few minutes of noise) → 35, `learned`; naps all at 60/120 → 60 not 30 (longest of the ties); naps under 15 min ignored; boundaries of the search range; age default switches at the band edges.
- [x] **4. `wakeBy`** (RED one at a time, the issue's scenarios): no timer → null; night sleep → null; under 4 months / from 36 months → null; the issue's case (start 13:00, c 35, limit 14:50 → 14:45, 3 cycles); limit between cycle ends picks the earlier end, never mid-cycle; cycle end passed less than 5 min ago still counts, 6 min ago doesn't; nap shorter than one cycle with one cycle fitting → that cycle end; no cycle end fits → `late` with `later` minutes; long nap past the usual length uses the unclamped bedtime (a bedtime that the shown plan clamps to +60 still reports the real lateness); an earlier wake that adds a nap is found by the full scan; fixed `target` wins over the usual bedtime; skips move the plan the same way the shown plan does.
- [x] **5. Setting.** `ChildPrefs` fields with defaults (core test: old stored prefs without the fields read as off / usual). Child-screen rows; saved and dropped on sign-out like the others.
- [x] **6. Dashboard line.** `features/wake-by/model.ts` (TDD for the texts), `WakeByLine.tsx`, wiring in `index.tsx`. Playwright in `e2e/tests/` (new `wake-by.spec.ts`): off by default; on → line while a nap runs, none without a running sleep; tap shows the detail. Seed a running nap through the API as `running.spec.ts` does.
- [ ] **7. Replay sanity check.** (Script output and fit threshold done; the run on real logs is the developer's, see `NOTES.md` "Replay".) Add the learned cycle (and its spread over the days) to `pnpm replay:naps` output, run it on real logs locally, note the result in `NOTES.md` without any personal data. A sanity check only; don't tune constants to it.
- [x] **8. Docs.** `CLAUDE.md` Architecture: one bullet (where `wakeBy` and `sleepCycle` live, the unclamped bedtime, per-child opt-in). `plans/README.md` row's status. Update issue #64 if anything changed from the spec written at planning.

## Assumptions

- The app can't see sleep stages. The cycle is an estimate from logged nap lengths; the copy says "around" and "estimate".
- Babies wake more easily near a cycle end. This is what the feature rests on; step 1 checks it against sources.
- Logged nap lengths are close enough to real ones. A parent who logs late will see a noisier learned cycle; the tie band and the age fallback keep it within range.
