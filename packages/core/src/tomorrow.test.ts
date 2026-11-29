import type { Sleep, Timer } from '@molly/api';
import { describe, expect, it } from 'vitest';

import { sleep } from '../test/fixtures';
import { dayPlan } from './day-plan';
import { dayRhythm, type DayRhythm } from './day-rhythm';
import { dayWindow } from './day-window';
import { DEFAULT_NAP_WINDOW, type NapWindow } from './nap';
import { tomorrowPlan, tomorrowWake, wakeOffRange } from './tomorrow';

/** Eight months old through November 2026 (made up): the 7–9 month band. */
const born = '2026-03-20';
const on = (day: number, hours: number, minutes = 0) => new Date(2026, 10, day, hours, minutes);
const span = (start: Date, end: Date, nap: boolean) => sleep({ start: start.toISOString(), end: end.toISOString(), nap });
const night = (day: number, bed: [number, number], wake: [number, number]) => span(on(day, ...bed), on(day + 1, ...wake), false);
const nap = (day: number, from: [number, number], to: [number, number]) => span(on(day, ...from), on(day, ...to), true);
/** A usual day on `day`: woke 06:45 (from the night before), naps 09:15–10:30 and 13:30–14:45, bed 19:00. */
const usualDay = (day: number) => [night(day - 1, [19, 0], [6, 45]), nap(day, [9, 15], [10, 30]), nap(day, [13, 30], [14, 45])];
/** The 14 days before the 20th, each a usual day, the 6th's night included. */
const pastWeeks = Array.from({ length: 14 }, (_, index) => usualDay(19 - index)).flat();
/** The 14 days before the 20th and the 20th itself, a usual day; bed at 19:05 starts the live night. */
const today = [...pastWeeks, ...usualDay(20)];
const tonight = (end: Date) => span(on(20, 19, 5), end, false);
const sleepTimer = (start: Date): Timer => ({ id: 1, child: 1, name: 'molly:sleep', start: start.toISOString(), duration: '', user: 1 });
const noTimer = null;
const rhythmAt = (sleeps: Sleep[], now: Date, setting: NapWindow = DEFAULT_NAP_WINDOW): DayRhythm => dayRhythm(sleeps, born, setting, now);
/** The live night as the dashboard has it. */
const liveNight = (sleeps: Sleep[], running: Timer | null, rhythm: DayRhythm, now: Date) => {
  const window = dayWindow({ sleep: sleeps, feeding: [], change: [], medication: [] }, running, rhythm, now);
  expect(window.kind).toBe('night');
  return window;
};

describe('the assumed wake after the live night', () => {
  it('is the usual wake once it is learned', () => {
    // Given
    const now = on(20, 22);
    const rhythm = rhythmAt(today, now);
    const running = sleepTimer(on(20, 19, 5));

    // When
    const wake = tomorrowWake(today, running, rhythm, liveNight(today, running, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 6, 45), source: 'usual' });
  });

  it('is Day starts while the wake is not learned yet', () => {
    // Given
    const now = on(20, 22);
    const sleeps = [...usualDay(19), ...usualDay(20)];
    const rhythm = rhythmAt(sleeps, now, { start: '07:00', end: '19:00' });
    const running = sleepTimer(on(20, 19, 5));

    // When
    const wake = tomorrowWake(sleeps, running, rhythm, liveNight(sleeps, running, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 7, 0), source: 'dayStarts' });
  });

  it('is the same calendar day after midnight', () => {
    // Given
    const now = on(21, 2);
    const rhythm = rhythmAt(today, now);
    const running = sleepTimer(on(20, 19, 5));

    // When
    const wake = tomorrowWake(today, running, rhythm, liveNight(today, running, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 6, 45), source: 'usual' });
  });

  it('is the next quarter hour once the usual wake has passed with the baby still asleep', () => {
    // Given
    const now = on(21, 7, 10);
    const rhythm = rhythmAt(today, now);
    const running = sleepTimer(on(20, 19, 5));

    // When
    const wake = tomorrowWake(today, running, rhythm, liveNight(today, running, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 7, 15), source: null });
  });

  it('is the real wake when the baby is already up in the early morning', () => {
    // Given
    const now = on(21, 6, 30);
    const sleeps = [...today, tonight(on(21, 6, 5))];
    const rhythm = rhythmAt(sleeps, now);

    // When
    const wake = tomorrowWake(sleeps, noTimer, rhythm, liveNight(sleeps, noTimer, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 6, 5), source: 'awake' });
  });

  it('is the usual wake after a night waking', () => {
    // Given
    const now = on(21, 3, 30);
    const sleeps = [...today, tonight(on(21, 3, 10))];
    const rhythm = rhythmAt(sleeps, now);

    // When
    const wake = tomorrowWake(sleeps, noTimer, rhythm, liveNight(sleeps, noTimer, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 6, 45), source: 'usual' });
  });

  it('is not the early wake once the baby is back asleep', () => {
    // Given
    const now = on(21, 6, 50);
    const sleeps = [...today, tonight(on(21, 6, 5))];
    const running = sleepTimer(on(21, 6, 40));
    const rhythm = rhythmAt(sleeps, now);

    // When
    const wake = tomorrowWake(sleeps, running, rhythm, liveNight(sleeps, running, rhythm, now), now);

    // Then
    expect(wake).toEqual({ at: on(21, 7, 0), source: null });
  });

  it.each([
    ['at the start of the morning range counts', on(21, 4, 45), 'awake'],
    ['a minute before it is a night waking', on(21, 4, 44), 'usual'],
  ] as const)('a wake %s', (_case, end, source) => {
    // Given
    const now = on(21, 5, 0);
    const sleeps = [...today, tonight(end)];
    const rhythm = rhythmAt(sleeps, now);

    // When
    const wake = tomorrowWake(sleeps, noTimer, rhythm, liveNight(sleeps, noTimer, rhythm, now), now);

    // Then
    expect(wake.source).toBe(source);
  });

  it('gives the plan today shows once the day starts from that wake', () => {
    // Given
    const sleeps = [...today, tonight(on(21, 6, 5))];
    const early = on(21, 6, 30);
    const rhythm = rhythmAt(sleeps, early);
    const wake = tomorrowWake(sleeps, noTimer, rhythm, liveNight(sleeps, noTimer, rhythm, early), early);
    const forecast = tomorrowPlan(sleeps, born, rhythm, wake.at, early);
    const later = on(21, 7, 0);

    // When
    const real = dayPlan(sleeps, noTimer, born, rhythmAt(sleeps, later), [], later);

    // Then
    expect(real.map(({ kind, start, end }) => ({ kind, start, end }))).toEqual(forecast.map(({ kind, start, end }) => ({ kind, start, end })));
  });
});

const forecastAt = (sleeps: Sleep[], wakeAt: Date, now: Date, birthDate: string | null = born) => tomorrowPlan(sleeps, birthDate, rhythmAt(sleeps, now), wakeAt, now);
const times = (plan: { kind: string; start: Date; end: Date }[]) => plan.map(({ kind, start, end }) => ({ kind, start, end }));
const widths = (plan: { start: Date; end: Date }[]) => plan.map(({ start, end }) => end.getTime() - start.getTime());

describe("tomorrow's plan", () => {
  it('is nap, nap and bedtime from the usual wake, none skipped', () => {
    // Given
    const now = on(20, 22);

    // When
    const plan = forecastAt(today, on(21, 6, 45), now);

    // Then
    expect(plan.map(({ kind, state, skipped }) => ({ kind, state, skipped }))).toEqual([
      { kind: 'nap', state: 'before', skipped: false },
      { kind: 'nap', state: 'before', skipped: false },
      { kind: 'bedtime', state: 'before', skipped: false },
    ]);
  });

  it("has windows as wide as today's plan gives from the same wake", () => {
    // Given
    const sleeps = [...today, tonight(on(21, 6, 45))];
    const forecast = forecastAt(sleeps, on(21, 6, 45), on(20, 22));
    const morning = on(21, 6, 50);

    // When
    const real = dayPlan(sleeps, noTimer, born, rhythmAt(sleeps, morning), [], morning);

    // Then
    expect(widths(forecast)).toEqual(widths(real));
  });

  it('moves every window for a later wake, not only the first', () => {
    // Given
    const now = on(20, 22);
    const usual = forecastAt(today, on(21, 6, 45), now);

    // When
    const later = forecastAt(today, on(21, 7, 30), now);

    // Then
    expect(later.map((sleep, index) => sleep.start > usual[index]!.start)).toEqual([true, true, true]);
  });

  it('is one nap and bedtime from a wake late enough to reach the usual bedtime after it', () => {
    // Given
    const now = on(20, 22);

    // When
    const plan = forecastAt(today, on(21, 12), now);

    // Then
    expect(plan.map(({ kind }) => kind)).toEqual(['nap', 'bedtime']);
  });

  it('is the same after a short nap and a missed one today', () => {
    // Given
    const now = on(20, 22);
    const shortNaps = [...pastWeeks, night(19, [19, 0], [6, 45]), nap(20, [9, 15], [9, 45])];

    // When
    const plan = forecastAt(shortNaps, on(21, 6, 45), now);

    // Then
    expect(times(plan)).toEqual(times(forecastAt(today, on(21, 6, 45), now)));
  });

  it.each([
    ['in the evening', on(20, 22)],
    ['after midnight', on(21, 2)],
  ])('counts the day just ended in its history %s', (_case, now) => {
    // Given
    const longNap = [...usualDay(19), night(19, [19, 0], [6, 45]), nap(20, [9, 15], [11, 15]), nap(20, [14, 0], [15, 15])];
    const usual = [...usualDay(19), ...usualDay(20)];

    // When
    const plan = forecastAt(longNap, on(21, 6, 45), now);

    // Then
    expect(plan[1]!.start).not.toEqual(forecastAt(usual, on(21, 6, 45), now)[1]!.start);
  });

  it.each([
    ['without a birth date', null],
    ['under 6 weeks old at the wake', '2026-10-12'],
    ['36 months old at the wake', '2023-11-21'],
  ])('is empty %s', (_case, birthDate) => {
    // Given
    const now = on(20, 22);

    // When
    const plan = forecastAt(today, on(21, 6, 45), now, birthDate);

    // Then
    expect(plan).toEqual([]);
  });
});

describe('a wake off the usual mornings', () => {
  it.each([
    ['the usual wake', on(21, 6, 45), false],
    ['the start of the morning range', on(21, 4, 45), false],
    ['a minute before it', on(21, 4, 44), true],
    ['the end of the morning range', on(21, 10), false],
    ['a minute after it', on(21, 10, 1), true],
  ])('is %s: off %s', (_case, wakeAt, off) => {
    // Given
    const rhythm = rhythmAt(today, on(20, 22));

    // When
    const result = wakeOffRange(rhythm, wakeAt);

    // Then
    expect(result).toBe(off);
  });
});
