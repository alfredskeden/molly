// What the sneak peek at tomorrow shows (issue #54, plans/implan-tomorrow-peek): pure, unit-tested. The
// dashboard keeps only the stepper offset; everything else is recomputed from it every render.

import type { Sleep, Timer } from '@molly/api';
import {
  ageInMonths,
  centreText,
  clockText,
  historyAt,
  likelyDetail,
  ringGhosts,
  tomorrowPlan,
  tomorrowWake,
  wakeOffRange,
  windowDate,
  type CentreText,
  type DayRhythm,
  type DayWindow,
  type LikelyDetail,
  type LikelySlot,
  type PastDay,
  type PlannedSleep,
  type RingGhost,
  type TomorrowWake,
} from '@molly/core';

import { disclaimer } from '@/features/dashboard/prediction-text';

const MINUTE_MS = 60_000;

/** What the dashboard has on hand. `live`: the live window is on screen, not a past one. */
export type ForecastInput = {
  live: boolean;
  window: DayWindow | null;
  sleeps: Sleep[];
  running: Timer | null;
  rhythm: DayRhythm;
  birthDate: string | null;
  now: Date;
};

export type Forecast = {
  /** The assumed wake, with the steps applied. */
  wake: Date;
  /** Where the unstepped wake came from; null once stepped. */
  source: TomorrowWake['source'];
  plan: PlannedSleep[];
  /** The wake is outside the mornings the app accepts as a wake: the forecast is likely off. */
  offRange: boolean;
  /** The ring's window: a day from the wake to the end of the bedtime window. */
  window: DayWindow;
  ghosts: RingGhost[];
  centre: CentreText;
  /** The pill's and the header's word: `Today` once the baby is up in the morning, else `Tomorrow`. */
  title: 'Tomorrow' | 'Today';
  /** The forecast day, `Sat 21 Nov`. */
  date: string;
  /** `Assuming wake at 06:45 (usual)`. */
  wakeLine: string;
  /** `Estimate · not medical advice`, or the age-only one. */
  disclaimer: string;
  /** What the detail's past-day row is, from the parent's side: the day just ended (`today`) or the one before (`yesterday`). */
  pastLabel: 'today' | 'yesterday';
  /** The days the forecast learns from, for the detail. */
  pastDays: PastDay[];
};

const SOURCE = { awake: 'awake', usual: 'usual', dayStarts: 'Day starts' } as const;

/**
 * Tomorrow's forecast, `offset` minutes from the assumed wake (the ±15 steppers), or null when it isn't
 * offered: not the live night, or no plan (no birth date, an age outside the guide at the wake).
 */
export function tomorrowForecast(input: ForecastInput, offset: number): Forecast | null {
  const { live, window, sleeps, running, rhythm, birthDate, now } = input;
  if (!live || !window || window.kind !== 'night' || !birthDate) return null;
  const assumed = tomorrowWake(sleeps, running, rhythm, window, now);
  const wake = new Date(assumed.at.getTime() + offset * MINUTE_MS);
  // The night sleep still running counts as the day just ended's bedtime.
  const history = running ? [...sleeps, runningSleep(running, now)] : sleeps;
  const plan = tomorrowPlan(history, birthDate, rhythm, wake, now);
  if (plan.length === 0) return null;
  const source = offset === 0 ? assumed.source : null;
  const day: DayWindow = { kind: 'day', start: wake, end: plan.at(-1)!.end, wake, clock: false };
  const naps = plan.filter((sleep) => sleep.kind === 'nap').length;
  const bedtime = plan.find((sleep) => sleep.kind === 'bedtime') ?? null;
  const awake = assumed.source === 'awake';
  return {
    wake,
    source,
    plan,
    offRange: wakeOffRange(rhythm, wake),
    window: day,
    ghosts: ringGhosts(day, plan, now, 0, { forecast: true }),
    centre: centreText({ state: 'forecast', wake, naps, bedtime: bedtime?.start ?? null }),
    title: awake ? 'Today' : 'Tomorrow',
    date: windowDate({ start: wake }),
    wakeLine: `Assuming wake at ${clockText(wake)}${source ? ` (${SOURCE[source]})` : ''}`,
    disclaimer: disclaimer(plan[0]!, ageInMonths(birthDate, wake)).text,
    pastLabel: awake ? 'yesterday' : 'today',
    pastDays: historyAt(history, rhythm, wake).pastDays,
  };
}

/** The panel of a forecast sleep: its past-day row is the day before the forecast's; `when` counts from now. */
export function forecastDetail(forecast: Forecast, slot: LikelySlot, now: Date): LikelyDetail | null {
  return likelyDetail(forecast.plan, slot, 0, forecast.pastDays, now, forecast.wake);
}

function runningSleep(running: Timer, now: Date): Sleep {
  return { id: -1, child: running.child, start: running.start, end: now.toISOString(), duration: '', nap: false, notes: null, tags: [] };
}
