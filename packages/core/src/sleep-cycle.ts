// The child's sleep cycle, for the wake-by suggestion (issue #64, plans/implan-wake-by). Sources and
// the reasoning behind every number: plans/implan-wake-by/NOTES.md, "Sources".

import type { PastDay } from './day-window';
import { ageInMonths } from './sleep-guide';

const MINUTE_MS = 60 * 1000;

/** How long one sleep cycle likely is, learned from past naps or the age default, and from how many naps. */
export type SleepCycle = { minutes: number; source: 'learned' | 'age'; naps: number };

export type CycleTuning = {
  /** The cycle lengths tried (minutes, whole). */
  range: { min: number; max: number };
  /** Age defaults: the last entry whose `fromMonths` the child has reached. */
  defaults: { fromMonths: number; minutes: number }[];
  /** Fewer naps than this: the age default. */
  learnFrom: number;
  /** Shorter sleeps are catnaps and don't count (as `catnapUnder`). */
  napFrom: number;
  /** A best score above this is no clear fit (naps spread at random score about 0.25): the age default. */
  fitUnder: number;
  /** A whole multiple of the best fit whose score is within this much of it wins (score is 0–0.5). */
  tieBand: number;
};

/**
 * Infant and toddler NREM/REM cycles lengthen with age: about 50 min at 3–8 months (Stern 1969), 57.5 at
 * 9 months (Jenni 2004), about 60 by 18–24 months (American Thoracic Society), 71 at 2.8 years (Lopp
 * 2017). All measured at night; naps are assumed to cycle alike. The range keeps room for noisy logs;
 * `learnFrom`, `fitUnder` and `tieBand` are Molly's own choices.
 */
export const CYCLE_TUNING: CycleTuning = {
  range: { min: 30, max: 75 },
  defaults: [
    { fromMonths: 0, minutes: 50 },
    { fromMonths: 9, minutes: 55 },
    { fromMonths: 18, minutes: 60 },
    { fromMonths: 24, minutes: 65 },
  ],
  learnFrom: 6,
  napFrom: 15,
  fitUnder: 0.15,
  tieBand: 0.02,
};

/**
 * The child's likely sleep cycle from past naps of `napFrom` or more, else the age default at `at`.
 * Each whole minute of the range is scored by how far the naps sit from its nearest whole multiple
 * (at least one cycle), as a share of the cycle, on average. A length's half fits as well as the
 * length itself, so a whole multiple of the best length within `tieBand` of it wins, the longest.
 * Naps that fit no length clearly (best score over `fitUnder`) give the age default too.
 */
export function sleepCycle(pastDays: PastDay[], birthDate: string, at: Date, tuning: CycleTuning = CYCLE_TUNING): SleepCycle {
  const lengths = pastDays
    .flatMap((day) => day.naps)
    .map((nap) => (Date.parse(nap.end) - Date.parse(nap.start)) / MINUTE_MS)
    .filter((minutes) => minutes >= tuning.napFrom);
  if (lengths.length < tuning.learnFrom) return { minutes: ageDefault(birthDate, at, tuning), source: 'age', naps: lengths.length };
  const { min, max } = tuning.range;
  let best = min;
  for (let cycle = min + 1; cycle <= max; cycle += 1) {
    if (score(lengths, cycle) < score(lengths, best)) best = cycle;
  }
  const ageCycle = { minutes: ageDefault(birthDate, at, tuning), source: 'age' as const, naps: lengths.length };
  if (score(lengths, best) > tuning.fitUnder) return ageCycle;
  let minutes = best;
  for (let multiple = 2; best * multiple <= max; multiple += 1) {
    if (score(lengths, best * multiple) <= score(lengths, best) + tuning.tieBand) minutes = best * multiple;
  }
  return { minutes, source: 'learned', naps: lengths.length };
}

/** The mean distance of the naps to the nearest whole multiple (≥ 1) of `cycle`, as a share of it. */
function score(lengths: number[], cycle: number): number {
  const distance = (minutes: number) => Math.abs(minutes - Math.max(1, Math.round(minutes / cycle)) * cycle) / cycle;
  return lengths.reduce((total, minutes) => total + distance(minutes), 0) / lengths.length;
}

function ageDefault(birthDate: string, at: Date, tuning: CycleTuning): number {
  const months = ageInMonths(birthDate, at);
  return tuning.defaults.filter((entry) => months >= entry.fromMonths).at(-1)!.minutes;
}
