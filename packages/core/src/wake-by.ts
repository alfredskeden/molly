// The wake-by suggestion for a running nap (issue #64, plans/implan-wake-by): the latest end of a sleep
// cycle at which waking still keeps the bedtime the parent wants. Nothing is stored.

import type { Sleep, Timer } from '@molly/api';

import { DAY_PLAN_TUNING, planBedtime, planFrom, type DayPlanTuning, type Skip } from './day-plan';
import { minutesPast, type DayRhythm } from './day-rhythm';
import { atClock } from './nap';
import { minutesAfter, napEndingAt, NEXT_SLEEP_TUNING, runningNap, type NextSleepTuning, type RunningNap } from './next-sleep';
import { CYCLE_TUNING, sleepCycle, type CycleTuning, type SleepCycle } from './sleep-cycle';
import { ageInMonths } from './sleep-guide';

const MINUTE_MS = 60 * 1000;

export type WakeByTuning = {
  /** Ages (months, at the nap's start) the suggestion is made for: from `fromMonths`, under `untilMonths`. */
  fromMonths: number;
  untilMonths: number;
  /** A cycle end still counts this many minutes after it passed (the light phase lasts a few minutes). */
  grace: number;
  /** Wakes are tried on this clock grid (minutes) when none of the cycle ends fits. */
  step: number;
};

export const WAKE_BY_TUNING: WakeByTuning = { fromMonths: 4, untilMonths: 36, grace: 5, step: 5 };

/**
 * `wake`: wake around `at`, the end of cycle `cycles`, and bedtime (the plan's start, not clamped)
 * lands at `bedtime`, at or before `target`. `late`: no cycle end keeps `target`; waking at the
 * earliest the suggestion allows puts bedtime at `bedtime`, `later` minutes after it.
 */
export type WakeBy =
  | { kind: 'wake'; at: Date; cycles: number; bedtime: Date; target: Date; cycle: SleepCycle }
  | { kind: 'late'; bedtime: Date; target: Date; later: number; cycle: SleepCycle };

/**
 * The suggestion for the running nap. `target` is the bedtime to keep (`HH:MM`), null for the usual
 * bedtime (`rhythm.bedtime`), on the nap's day. Each cycle end (`start + k × cycle`, k ≥ 1, at most
 * `grace` minutes ago, not after the target) is tried, latest first: the day is planned as if the nap
 * ended then (`napEndingAt`, `planFrom` with the late clamp off and today's skips) and the first whose
 * bedtime start keeps the target wins. Every end is tried because an earlier wake can fit one more nap
 * and so move bedtime later. Null without a running nap (none, or the night), a birth date, or an age
 * in `fromMonths`–`untilMonths`.
 */
export function wakeBy(
  sleeps: Sleep[],
  running: Timer | null,
  birthDate: string | null,
  rhythm: DayRhythm,
  skips: Skip[],
  target: string | null,
  now: Date,
  tuning: WakeByTuning = WAKE_BY_TUNING,
  cycleTuning: CycleTuning = CYCLE_TUNING,
  planTuning: DayPlanTuning = DAY_PLAN_TUNING,
  nextTuning: NextSleepTuning = NEXT_SLEEP_TUNING,
): WakeBy | null {
  if (!running || !birthDate) return null;
  const start = new Date(running.start);
  const months = ageInMonths(birthDate, start);
  if (months < tuning.fromMonths || months >= tuning.untilMonths) return null;
  const nap = runningNap(sleeps, running, birthDate, rhythm, now, nextTuning, planTuning);
  if (!nap) return null;
  const cycle = sleepCycle(nap.before.pastDays, birthDate, start, cycleTuning);
  const keep = target ? atClock(now, 0, target) : minutesPast(now, 0, rhythm.bedtime);
  const bedtimeAt = (wake: Date) => bedtimeIfWoken(nap, wake, skips, now, planTuning, nextTuning);
  for (let end = cycleEndBy(start, cycle.minutes, keep, now, tuning.grace); end; end = earlierEnd(start, cycle.minutes, end, now, tuning.grace)) {
    const bedtime = bedtimeAt(end.at);
    if (bedtime <= keep) return { kind: 'wake', ...end, bedtime, target: keep, cycle };
  }
  // The earliest wake the suggestion allows: the next mark on the grid, but never below one cycle.
  const grid = new Date(Math.ceil(now.getTime() / (tuning.step * MINUTE_MS)) * tuning.step * MINUTE_MS);
  const oneCycle = minutesAfter(start, cycle.minutes);
  const bedtime = bedtimeAt(grid > oneCycle ? grid : oneCycle);
  const later = Math.max(0, Math.round((bedtime.getTime() - keep.getTime()) / MINUTE_MS));
  return { kind: 'late', bedtime, target: keep, later, cycle };
}

/**
 * The latest cycle end (`start + k × cycle`, k ≥ 1) at or before `latest` that passed at most `grace`
 * minutes before `now`, with its k, or null.
 */
export function cycleEndBy(start: Date, cycle: number, latest: Date, now: Date, grace = WAKE_BY_TUNING.grace): { at: Date; cycles: number } | null {
  const cycles = Math.floor((latest.getTime() - start.getTime()) / (cycle * MINUTE_MS));
  if (cycles < 1) return null;
  const at = minutesAfter(start, cycles * cycle);
  return at.getTime() >= now.getTime() - grace * MINUTE_MS ? { at, cycles } : null;
}

/** The cycle end before `end`, under the same rules as `cycleEndBy`. */
function earlierEnd(start: Date, cycle: number, end: { at: Date; cycles: number }, now: Date, grace: number) {
  return cycleEndBy(start, cycle, minutesAfter(end.at, -cycle), now, grace);
}

/** Where the plan's bedtime starts, unclamped, if the running nap ends at `wake`. */
function bedtimeIfWoken(nap: RunningNap, wake: Date, skips: Skip[], now: Date, planTuning: DayPlanTuning, nextTuning: NextSleepTuning): Date {
  const plan = planFrom(napEndingAt(nap, wake, planTuning), skips, now, planTuning, nextTuning, { clampLate: false });
  return planBedtime(plan)!.start;
}
