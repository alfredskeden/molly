// The sneak peek at tomorrow (issue #54, plans/implan-tomorrow-peek): during the live night, the day
// plan started from an assumed morning wake instead of a real one. Nothing is stored.

import type { Sleep, Timer } from '@molly/api';

import { DAY_PLAN_TUNING, planFrom, type DayPlanTuning, type PlannedSleep } from './day-plan';
import { minutesPast, type DayRhythm } from './day-rhythm';
import { usualWakeAfter, wakeRange } from './day-window';
import { historyAt, NEXT_SLEEP_TUNING, type NextSleepTuning } from './next-sleep';
import { sleepGuide } from './sleep-guide';

const QUARTER_MS = 15 * 60 * 1000;

/**
 * The wake tomorrow's forecast starts from, and where it comes from: the baby's real wake (`awake`),
 * the learned usual wake (`usual`), the child's "Day starts" setting (`dayStarts`), or none (null:
 * the usual wake has passed with the baby still asleep, so the next quarter hour).
 */
export type TomorrowWake = { at: Date; source: 'awake' | 'usual' | 'dayStarts' | null };

/**
 * The assumed wake after the live night (`night`, as `dayWindow` gives it). First match wins:
 * - no sleep running and the last sleep ended inside the coming morning's wake range (`wakeRange`):
 *   that end, the baby is up though the ring is still night until the day is confirmed;
 * - the usual wake after the night's start, while it's still ahead (`usual` once learned, else
 *   `dayStarts`: the rhythm's wake is then the setting);
 * - the next quarter hour after `now`.
 * A sleep end before the range is a night waking, not a wake.
 */
export function tomorrowWake(sleeps: Sleep[], running: Timer | null, rhythm: DayRhythm, night: { start: Date }, now: Date): TomorrowWake {
  const usual = usualWakeAfter(rhythm, night.start);
  const range = wakeRange(rhythm, usual);
  const last = running ? null : lastEnd(sleeps, now);
  if (last && last > night.start && last >= range.start && last <= range.end) return { at: last, source: 'awake' };
  if (usual > now) return { at: usual, source: rhythm.wakeLearned ? 'usual' : 'dayStarts' };
  return { at: new Date((Math.floor(now.getTime() / QUARTER_MS) + 1) * QUARTER_MS), source: null };
}

/** The latest sleep end at or before `now`, or null. */
function lastEnd(sleeps: Sleep[], now: Date): Date | null {
  const ends = sleeps.map((entry) => Date.parse(entry.end)).filter((end) => end <= now.getTime());
  return ends.length > 0 ? new Date(Math.max(...ends)) : null;
}

/**
 * Tomorrow's likely sleeps from a wake at `wakeAt`, through the same chain as today's plan
 * (`planFrom`): the first wake window, no naps yet, no skips, bedtime not moved for short naps, past
 * days counted back from `wakeAt` (so the day just ended counts, before and after midnight alike).
 * Empty without an age band at `wakeAt` (no birth date, under 6 weeks, 36 months and older).
 */
export function tomorrowPlan(
  sleeps: Sleep[],
  birthDate: string | null,
  rhythm: DayRhythm,
  wakeAt: Date,
  now: Date,
  tuning: DayPlanTuning = DAY_PLAN_TUNING,
  nextTuning: NextSleepTuning = NEXT_SLEEP_TUNING,
): PlannedSleep[] {
  const band = birthDate ? sleepGuide(birthDate, wakeAt) : null;
  if (!band) return [];
  const { pastDays, usualNaps } = historyAt(sleeps, rhythm, wakeAt, nextTuning, tuning);
  const context = {
    anchor: wakeAt,
    slot: 1,
    band,
    pastDays,
    bedtime: minutesPast(wakeAt, 0, rhythm.bedtime),
    bedtimeKnown: rhythm.bedtimeLearned,
    usualNaps,
    naps: [],
    earlier: 0,
  };
  return planFrom(context, [], now, tuning, nextTuning);
}

/** Whether `wakeAt` falls outside the range a morning wake must be in to start its day (`wakeRange`). */
export function wakeOffRange(rhythm: DayRhythm, wakeAt: Date): boolean {
  const range = wakeRange(rhythm, wakeAt);
  return wakeAt < range.start || wakeAt > range.end;
}
