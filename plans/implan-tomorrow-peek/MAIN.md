# Sneak peek at tomorrow

GitHub issue #54 (the agreed spec, with Gherkin scenarios). Builds on `plans/implan-day-plan/` (`dayPlan`), `plans/implan-nap-detail/` (`LikelyPanel`), `plans/implan-ring-day-nav/` (`Pager`) and `plans/implan-day-night/` (`DayRhythm`). Verified facts and decisions are in [`NOTES.md`](NOTES.md), the picture in [`MENTAL_MODEL.md`](MENTAL_MODEL.md), the Definition of Done in [`TEST_STRATEGY.md`](TEST_STRATEGY.md). Work on a branch cut from `develop`, PR with `gh pr create --base develop`.

## Outcome

During the live night, a parent taps **Tomorrow ›** (**Today ›** once the baby is up in the early morning) and sees the coming day as a forecast: a day ring with tomorrow's likely naps and bedtime, planned from an assumed morning wake (the real one, when the baby is already up in the early morning). The wake is stated ("Assuming wake at 06:45 (usual)") and can be nudged ±15 min; the plan follows. Nothing is stored or sent to Baby Buddy. Tapping a forecast sleep opens its detail, read-only. `‹` with the live night's title (or Android back) returns to the live night; the morning wake closes the forecast by itself.

Web and Android. Not in the widgets, the lock-screen notification or nap reminders.

## Decisions

| Question | Decision |
| --- | --- |
| When is it offered | Only while the live window is a night (`liveWindow.kind === 'night'`), on the live view, and only when `tomorrowPlan` returns a plan (birth date known, age 6 weeks–36 months at the assumed wake). Not in the evening before bedtime, not on past rings. |
| Where the entry is | A row in the window row's place above the tiles on the live night (the window row is empty at night): `Tomorrow ›` (or `Today ›`, see Labels) as an `InkButton`. |
| The assumed wake | In order: (1) **already awake**: no sleep running and the last sleep ended inside the coming morning's wake range (`wakeRange` for the day of the live night's `end`) → that sleep's end, source `awake` ("Assuming wake at 06:20 (awake)"). This is the early-morning case: the baby is up but the ring is still night until the day is confirmed, and the peek should start from the real wake without stepping to it. (2) Otherwise `usualWakeAfter(rhythm, liveNight.start)`, which is the live night's `end`: source `usual` when `rhythm.wakeLearned`, otherwise `Day starts` (`rhythm.wake` is then the setting). (3) If that time has already passed (baby still asleep past the usual wake), the next quarter hour after now, with no source in brackets. A night waking (a sleep end before the range) is not a wake. |
| Adjusting | ±15 min steppers. Per view only: plain React state, reset whenever the forecast opens. |
| How far | Free. When the wake falls outside the morning-wake range the app accepts for that day (`wakeRange` in `day-window.ts`: the age's `before`/`after` around the usual wake and Day starts), a line says the forecast is likely off. No hard stop. |
| Labels | Pill and title say **Tomorrow**, also after midnight; the date line under the title (`windowDate`) says which day. Exception: when the wake is the real one (source `awake`: the baby is up in the morning, not a night waking), the day is already starting, so pill and title say **Today**. The header's back pill names the live night by its own title (`windowTitle`: `Tonight` / `Last night`), not a fixed word. |
| History | Tomorrow is planned as if it were the wake: past days counted back from the assumed wake (`pastDays(sleeps, withoutPlan(rhythm), wakeAt, 14)`), so the day just ended counts, before and after midnight alike. The usual wake/bedtime stay as the app's rhythm has them. |
| Skips | None. Today's skips never carry over. Short naps today don't move tomorrow's bedtime (`earlier: 0`). |
| Window width | Unchanged: the same `predictSleep` chain `dayPlan` runs, so each window is as wide as the same nap's would be today. |
| Look | A day ring (`kind: 'day'`, wake → end of bedtime window) with only likely-sleep outlines, all faint (none `next`), labelled with clock times instead of "in 1h 16m". Centre: `Forecast` / the assumed wake / `naps · bedtime` summary. No logged sleeps, marks or needs on it. |
| Detail | `LikelyPanel` with `onWhy`, `onSkip`, `onStart`, `bell` all null. Its "yesterday" row is the day before the forecast day, labelled from the parent's side: **Today** under a "Tomorrow" forecast (the day just ended), **Yesterday** under a "Today" forecast. `when` stays relative to now. |
| Leaving | `‹` (the live night's title) in the header, Android back (after closing an open detail), the live window turning to day, the "back to live" return rule (`useOnLive`), a child switch. No one-minute snap-back timer (past rings have one; the forecast is read and adjusted). |

## Design

### Core: one chain, two starting points

`dayPlan` today does two things: builds a `SleepContext` from now (`sleepContext`) and chains sleeps from it. Split those, so tomorrow uses the same chain from a context it builds itself.

- **`next-sleep.ts`**: pull the history part of `awakeContext` (long sleeps, `pastDays` with `withoutPlan`, `usualNapCount`) into an exported helper, e.g. `historyAt(sleeps, rhythm, at, tuning, planTuning)`, which both `awakeContext` and tomorrow call.
- **`day-plan.ts`**: the loop body of `dayPlan` (from `predictSleep` of the anchor to the pushed bedtime) becomes `planFrom(context, skips, now, tuning, nextTuning)`. `dayPlan` = `sleepContext` + `planFrom` + its `dropAfter` check.
- **New `packages/core/src/tomorrow.ts`**:
  ```ts
  export type TomorrowWake = { at: Date; source: 'awake' | 'usual' | 'dayStarts' | null };
  /** The assumed wake after the live night (see Decisions): the real one if the baby is already up in the morning range. */
  export function tomorrowWake(sleeps: Sleep[], running: Timer | null, rhythm: DayRhythm, night: { start: Date; end: Date }, now: Date): TomorrowWake;
  /** Tomorrow's likely sleeps from a wake at `wakeAt`: slot 1, no naps, no skips, past days counted from `wakeAt`. Empty without a band at `wakeAt`. */
  export function tomorrowPlan(sleeps: Sleep[], birthDate: string | null, rhythm: DayRhythm, wakeAt: Date, now: Date, tuning?, nextTuning?): PlannedSleep[];
  /** Whether `wakeAt` is outside the morning-wake range for its day. */
  export function wakeOffRange(rhythm: DayRhythm, wakeAt: Date): boolean;
  ```
  The context: `anchor: wakeAt`, `slot: 1`, `band: sleepGuide(birthDate, wakeAt)`, history from `historyAt(…, wakeAt)`, `bedtime: minutesPast(wakeAt, 0, rhythm.bedtime)`, `bedtimeKnown: rhythm.bedtimeLearned`, `naps: []`, `earlier: 0`. Then `planFrom(context, [], now)`. `wakeOffRange` needs `wakeRange` exported (or a small exported wrapper for one day).

### Core helpers the view needs

- **`likelyDetail`**: `now` does two jobs (the `when` text and which day is "yesterday"). Add an optional `day` (default `now`) for the second; the forecast passes `wakeAt`.
- **`ringGhosts`**: an option for the forecast: every ghost `next: false`, labels as clock times (`clockText`) instead of `soonText`, ended windows kept (none end before the wake anyway).
- **`ring.ts` centre**: a `forecast` `CentreState` (`Forecast` / wake clock / `2 naps · bed 19:00`), or the app builds that text; implementer's call, keep it unit-tested either way.

### App: a third view

The dashboard is live or showing a past window (`viewKey`, `showingPrevious`, `live = !showingPrevious` in `app/(main)/index.tsx`). Add the forecast as its own state, kept out of the 1400-line screen where possible:

- **`features/tomorrow/model.ts`** (pure, unit-tested): from the live window, rhythm, sleeps, birth date, now and the stepper offset, gives `null` (not offered) or `{ wake, source, plan, offRange, window, ghosts, centre, title, date, disclaimer }`.
- **`features/tomorrow/use-tomorrow.ts`**: `open`, `close`, `step(±15)` state; closes itself when the live window stops being a night.
- **Dashboard**: `showLive` also closes the forecast (so return, child switch and "Back to now" paths all close it); Android back order becomes editor → likely panel → picker → forecast/past window. In forecast mode: header is the `Pager` with `‹` plus the live night's title and no `›` (make `Pager`'s `next` optional, and let `previous` show the live pill as `next` does today), the ring gets the forecast window and ghosts only, `select` opens the forecast's `likelyDetail`, the panel area shows the stepper row (`− 15`, `Assuming wake at 06:45 (usual)`, `+ 15`), the off-range line when set, the disclaimer (`disclaimer(plan[0], ageMonths)`), then nothing else (no tiles: nothing to log on a forecast).
- **Copy**: `Tomorrow`, `Forecast`, the "assuming wake" line, the off-range line and the detail's `Today` row label are new strings. Follow how `copy.ts` handles the likely panel's labels (themed with a `PLAIN` twin for screen readers).

## Steps

TDD in `packages/core` and for `features/tomorrow/model.ts` (Vitest, Given / When / Then, zero → one → many, then boundaries). Fixtures are made up (the issue's times: 8 months, usual wake 06:45, usual bedtime 19:00, two naps), never real logs.

- [x] **1. Refactor first, no behaviour change.**
  - Extract `historyAt` from `awakeContext` and `planFrom` from `dayPlan` (Design). Whole core suite green, unchanged.
  - `likelyDetail` gains the optional `day`; existing tests unchanged.
  - Export what `wakeOffRange` needs from `day-window.ts`.
- [x] **2. `tomorrowWake`** (RED one at a time):
  - Learned wake: night from 19:05, at 22:00 → 06:45 next day, `usual`.
  - Not learned, Day starts 07:00 → 07:00, `dayStarts`.
  - After midnight (02:00) → 06:45 the same calendar day.
  - Usual wake passed (07:10, still asleep) → 07:15, source null.
  - Already awake: night sleep 19:05–06:05, no timer, at 06:30 (still night: up less than the age's threshold, not within `onTime`) → 06:05, `awake`.
  - Awake but the wake was a night waking (sleep ended 03:10, at 03:30) → the usual wake, `usual`.
  - Back asleep (a timer running since 06:40 after the 06:05 end) → not `awake`; the usual rule.
  - Boundaries: a sleep end exactly at the range's start counts; one minute before it doesn't.
  - Hand-over: once the day starts from that wake, today's `dayPlan` shows the same naps and bedtime the forecast showed from it (same wake, no skips, no naps yet), so the peek doesn't jump at the morning.
- [x] **3. `tomorrowPlan`**:
  - Usual wake, two usual naps → nap, nap, bedtime, in order, all `before`, none skipped.
  - Windows as wide as `dayPlan`'s for the same slot from the same wake (compare against `dayPlan` run at that wake on a fixture day).
  - A later wake (07:30) moves every window by the chain, not just the first.
  - A much later wake reaches the usual bedtime after one nap → nap, bedtime.
  - Today's skip notes and short naps don't change it.
  - Past days counted from the wake: the day just ended is in the history (its nap length moves tomorrow's nap 2), at 22:00 and at 02:00 alike.
  - No birth date, under 6 weeks or 36 months+ at the wake → empty.
  - `wakeOffRange`: inside → false; one minute past the range's edge → true; both edges.
- [x] **4. Ring and detail helpers**: `ringGhosts` forecast option (all faint, clock labels); `likelyDetail` with `day: wakeAt` gives today's sleep as `yesterday`; the centre text.
- [x] **5. `features/tomorrow/model.ts`** (unit tests): offered only on a live night with a plan; the stepper offset moves the wake and the plan; offset reset on open; `title` (pill and header) is `Tomorrow` at 22:00 and at 02:00, `Today` when the wake source is `awake`, and stays `Today` after stepping from that wake; the detail's past-day row label is `Today` / `Yesterday` to match; `offRange` set past the range.
- [x] **6. Wire the dashboard** (Design → App). No TDD; `pnpm typecheck` and `pnpm lint` green, the existing dashboard specs green.
- [x] **7. Playwright** `e2e/tests/tomorrow.spec.ts`, one test per Gherkin scenario in issue #54 that the web can show (all but Android back), seeded with the issue's fixture days and `page.clock`. Check that no request other than GETs leaves while the forecast is open.
- [x] **8. Docs**: `CLAUDE.md` "Next-sleep prediction" (one sentence: tomorrow's forecast during the night, `tomorrowPlan`, nothing stored); doc comments of `dayPlan`, `planFrom`, `historyAt`, `likelyDetail`, `ringGhosts`; `plans/README.md` row.
- [x] **9. Wrap-up.** (Android emulator checks open: no emulator on this machine during the run.) `implan-cleanup` wrap-up sweep over the diff; `pnpm check` and `pnpm e2e` green; `pnpm replay:fixtures` unchanged (the refactor must not move a score); PR into `develop`; issue #54 rewritten in Gherkin with anything that changed. Android checks (back button, look on a phone) are on the emulator; the developer's own phone checks are theirs.

## Not in this plan

Widgets, the lock-screen notification, reminders for tomorrow's naps, storing an adjusted wake, forecasts beyond tomorrow, a time picker for the wake.
