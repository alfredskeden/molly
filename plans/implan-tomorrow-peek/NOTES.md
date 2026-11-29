# Notes: tomorrow peek

## Verified in the code (develop @ 5d200ce)

- `dayPlan` (`packages/core/src/day-plan.ts:42`) = `sleepContext` + a loop of `predictSleep` from the anchor until bedtime + a `dropAfter` check. The loop body is self-contained given a `SleepContext`; that is what `planFrom` extracts.
- `awakeContext` (`next-sleep.ts`) returns null at night (`dayWindow(...).kind === 'night'`) and after `staleAfter` (6 h) since the last wake, so `dayPlan` is always empty during the night. Tomorrow cannot go through it.
- `awakeContext` builds `pastDays` from `now` (`daysBefore(sleeps, withoutPlan(rhythm), now, 14)`). `pastDays` starts at the calendar day before `now`, so at 22:00 the day just ended is **not** history, at 02:00 it is. Counting from the assumed wake avoids that jump.
- `bedtime` in the context is `minutesPast(now, 0, rhythm.bedtime)`: today's date. Tomorrow needs it on the wake's date.
- `rhythm.wake` is the learned median when `wakeLearned`, else the child's Day starts (`day-rhythm.ts` `dayRhythm`). `wakeLearned` is false under 3 months (`age.learnsWake`), so the source label follows `wakeLearned` alone.
- The live night ends at `usualWakeAfter(rhythm, start)` (`day-window.ts:267`): the default wake.
- `wakeRange(rhythm, day, days)` (`day-window.ts:184`, private): `[min(usual wake, Day starts) − band.before, max(...) + band.after]`. The range a wake must fall in to start the day.
- `sleepGuide(birthDate, at)` is null under 6 weeks and from 36 months: no band, no plan.
- `likelyDetail` (`likely-detail.ts:46`) uses `now` both for `whenText` and for picking "yesterday" (`pastSleeps`, line 87).
- `ringGhosts` (`ring.ts:166`) labels naps with `soonText` (`in 1h 16m`) and marks the first as `next` (filled).
- `LikelyPanel` already takes `onWhy`, `onSkip`, `onStart`, `bell` as nullable; labels are themed (`copy.likelyYesterday` …) with `PLAIN` twins.
- `Pager` (`features/dashboard/Pager.tsx`) always has a `next`; the ink pill is used for `next.live`.
- Past rings snap back to live after `SNAP_BACK_MS` (60 s, `index.tsx:150`); `showLive` is what every "back to live" path calls (return, Back to now, Android back).

## Decisions (from planning, 2026-11-28)

- Wake adjusted with ±15 min steppers only.
- Free range, with an "likely off" line outside `wakeRange`.
- "Tomorrow" on pill and title, also after midnight; date line disambiguates. Except when the wake is the real one (source `awake`): then "Today", since the day is already starting (developer's call). Known overlap: under a live night after midnight, `windowTitle` also calls the day before it "Today" when paging back; the date lines differ, accepted.
- The detail's past-day row reads "Today" under a Tomorrow forecast and "Yesterday" under a Today forecast.
- History counted from the assumed wake (see above).
- No snap-back timer on the forecast; it closes through `showLive` and when the morning starts.
- If the baby is already awake in the early morning (no sleep running, last sleep ended inside the coming morning's `wakeRange`) while the ring is still night, the assumed wake is that real wake, source `awake`. Asked for by the developer: peeking at the day in the morning should start from the actual wake, not need stepping to it. The ring stays night for up to the age's `awake` minutes after a wake that isn't within `onTime` of the usual wake (`plans/implan-on-time-wake/`), so this window is real.
- If the usual wake has already passed while the baby is still asleep, the assumed wake is the next quarter hour after now, with no source in brackets.
- Entry is a `Tomorrow ›` row in the window row's place on the live night (the window row is empty at night).
- The detail's "yesterday" row on the forecast is today, labelled "Today".

## Cleanup sweep (planning)

Nothing to remove: the feature replaces no behaviour. Refactors folded into step 1 and the design: `planFrom` / `historyAt` extraction (avoids a second copy of the chain and the history), `likelyDetail`'s `now` doing two jobs, `Pager` assuming a `next`.

Spotted, not in scope: `app/(main)/index.tsx` is ~1400 lines; the forecast goes in `features/tomorrow/` to avoid growing it further, but splitting the screen is its own ticket.

## Built (2026-11-29)

- `wakeRange(rhythm, day, days = 0)` is now exported from `day-window.ts` (was private); `tomorrowWake` takes the range of the day of the usual wake after the night's start, not of the live window's `end` (that end is pushed to at least now + 30 min).
- `historyAt` filters past naps with the same `catnapUnder` rule `awakeContext` uses (one `isLong` helper).
- The forecast's history includes the running night sleep (as ending now), so the day just ended has its bedtime.
- The steppers drop the source in brackets once stepped ("Assuming wake at 07:30"); the title stays `Today` after stepping from a real wake.
- New themed copy `likelyToday` (the detail's past-day row under a Tomorrow forecast): `Today`, `This round`, `This mission`, `This match`, `today`. "Tomorrow", "Forecast" and the wake line stay plain, as `windowTitle` and past centres do.
- `useTomorrow(childId)` keys the offset to the child, so a switch closes the forecast without an effect.
- Fixture timings (8 months, wake 06:45, naps 09:15–10:30 and 13:30–14:45, bed 19:00): forecast nap 08:55–09:35, nap 13:10–13:50, bedtime 18:40–19:20; morning-wake range 04:45–10:00 (Day starts 07:00).

## Emulator checks (emulator-5554, release APK, 2026-11-29)

SDK at `$ANDROID_HOME` (`/opt/homebrew/share/android-commandlinetools`), AVD `molly`; test Baby Buddy via `adb reverse tcp:4778 tcp:4778`, seeded with the made-up 8-month fixture (night from 19:05, run at 08:52 with the sleep still running, so the wake was "09:00", no source).

- Forecast ring, `‹ Tonight` pill, steppers and disclaimer render in the term theme; the detail is read-only with the `today` row.
- Found and fixed: the detail's footer said "Later times shift as you log" on the forecast (`LikelyPanel` `forecast` prop drops it; e2e asserts it).
- Android back: detail → forecast → live night → leaves the app. A minute away with the forecast open: back on the live night.
- Font scale 2.0: the wake line wraps to three lines, steppers fit; the header date is cut ("Sun 29 …") beside the wide `‹ Tonight` pill, as on past rings.
- Dark (Classic, Colours: Night) at font 1.0 and 2.0: dashed ghosts, `Forecast` centre, steppers, read-only detail (no "shift as you log") and the off-range line all read well. At 2.0 the header title shrinks and the date cuts ("Mo…") beside `‹ Tonight`; a nap's detail runs past the screen bottom but scrolls; changing the font size restarts the screen, which closes the forecast (screen state, as planned).
- The off-range line started at 11:45 on the emulator, 10:45 in the e2e spec: `wakeRange` spans usual wake and the child's Day starts, which differed on that device. Expected.
- Emulator time trick: shifting the device clock breaks the running timer (checked against the server); set the timezone instead (`cmd alarm set-timezone`) and seed in that zone.
- Not run: widgets and the notification while open.
- Seen, by design: at 08:52 with the night sleep still running, the header says "Tomorrow" for the day already under way (date line Sun 29 Nov) and the back pill "Tonight".

## Cleanup sweep (wrap-up)

Nothing to remove: the feature replaces no behaviour. Applied: one `isLong` helper in `next-sleep.ts` instead of the same predicate twice.

Spotted, not in scope: the dashboard's likely detail builds a whole `sleepContext` just for its `pastDays` (`app/(main)/index.tsx`); `historyAt` could serve it, but the running-sleep case counts history from the sleep's start, so it'd be a small behaviour change. `index.tsx` is still ~1450 lines.

## Open

None.
