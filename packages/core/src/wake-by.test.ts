import type { Sleep, Timer } from '@molly/api';
import { describe, expect, it } from 'vitest';

import { sleep } from '../test/fixtures';
import { dayRhythm } from './day-rhythm';
import type { Skip } from './day-plan';
import { DEFAULT_NAP_WINDOW } from './nap';
import { cycleEndBy, wakeBy as wakeWith } from './wake-by';

/** Eight months old all through September 2026. */
const born = '2026-01-10';
const on = (day: number, hours: number, minutes = 0) => new Date(2026, 8, day, hours, minutes);
const night = (day: number, bed: [number, number], wake: [number, number]) =>
  sleep({ start: on(day, ...bed).toISOString(), end: on(day + 1, ...wake).toISOString(), nap: false });
const nap = (day: number, from: [number, number], to: [number, number]) =>
  sleep({ start: on(day, ...from).toISOString(), end: on(day, ...to).toISOString(), nap: true });
const sleepTimer = (start: Date): Timer => ({ id: 1, child: 1, name: 'molly:sleep', start: start.toISOString(), duration: '', user: 1 });
const noSkips: Skip[] = [];
const usualBedtime = null;

/**
 * The 10 days up to the 19th: woke 06:30, napped 09:30–10:05 (35 min) and 13:20–14:30 (70 min), bed
 * 19:00. A cycle of 35 min; 4:30 awake before bed, so a bedtime window from 4:10 after the last wake.
 */
const twoNapDays = Array.from({ length: 10 }, (_, index) => [
  night(18 - index, [19, 0], [6, 30]),
  nap(19 - index, [9, 30], [10, 5]),
  nap(19 - index, [13, 20], [14, 30]),
]).flat();
/** Today, the 20th: woke 06:30, napped 09:30–10:05, a nap running since 13:00. */
const today = [...twoNapDays, night(19, [19, 0], [6, 30]), nap(20, [9, 30], [10, 5])];
const napSince13 = sleepTimer(on(20, 13, 0));

/** `wakeBy` with the rhythm learned from the same sleeps, as the app calls it. */
const wakeBy = (sleeps: Sleep[], running: Timer | null, birthDate: string | null, target: string | null, now: Date, skips = noSkips) =>
  wakeWith(sleeps, running, birthDate, dayRhythm(sleeps, birthDate, DEFAULT_NAP_WINDOW, now), skips, target, now);

describe('no wake-by suggestion', () => {
  it.each([
    ['no sleep runs', today, null, born, on(20, 14)],
    ['the running sleep is the night', [...today, nap(20, [13, 0], [14, 10])], sleepTimer(on(20, 19, 5)), born, on(20, 19, 30)],
    ['the child has no birth date', today, napSince13, null, on(20, 14)],
    ['the child is under 4 months', today, napSince13, '2026-05-21', on(20, 14)],
    ['the child is 36 months', today, napSince13, '2023-09-20', on(20, 14)],
  ])('is made when %s', (_case, sleeps, running, birthDate, now) => {
    // Given
    const inputs = { sleeps, running, birthDate, now };

    // When
    const suggestion = wakeBy(inputs.sleeps, inputs.running, inputs.birthDate, usualBedtime, inputs.now);

    // Then
    expect(suggestion).toBeNull();
  });
});

describe('cycleEndBy', () => {
  it('is the latest cycle end at or before the latest wake', () => {
    // Given
    const start = on(20, 13);

    // When
    const end = cycleEndBy(start, 35, on(20, 14, 50), on(20, 14));

    // Then
    expect(end).toEqual({ at: on(20, 14, 45), cycles: 3 });
  });

  it('is never a time mid-cycle, however close the latest wake is to the next end', () => {
    // Given
    const start = on(20, 13);

    // When
    const end = cycleEndBy(start, 35, on(20, 15, 19), on(20, 14));

    // Then
    expect(end).toEqual({ at: on(20, 14, 45), cycles: 3 });
  });

  it.each([
    ['5 minutes ago still counts', on(20, 14, 50), { at: on(20, 14, 45), cycles: 3 }],
    ['6 minutes ago does not', on(20, 14, 51), null],
  ])('takes a cycle end that passed %s', (_case, now, expected) => {
    // Given
    const start = on(20, 13);

    // When
    const end = cycleEndBy(start, 35, on(20, 15), now);

    // Then
    expect(end).toEqual(expected);
  });

  it('is none below one cycle', () => {
    // Given
    const start = on(20, 13);

    // When
    const end = cycleEndBy(start, 35, on(20, 13, 30), on(20, 13, 10));

    // Then
    expect(end).toBeNull();
  });
});

describe('the wake-by suggestion', () => {
  it('is the latest cycle end that keeps the usual bedtime', () => {
    // Given
    const now = on(20, 14);

    // When
    const suggestion = wakeBy(today, napSince13, born, usualBedtime, now);

    // Then
    expect(suggestion).toMatchObject({
      kind: 'wake',
      at: on(20, 14, 45),
      cycles: 3,
      bedtime: on(20, 18, 55),
      target: on(20, 19),
      cycle: { minutes: 35, source: 'learned' },
    });
  });

  it('keeps a fixed bedtime over the usual one', () => {
    // Given
    const now = on(20, 14);

    // When
    const suggestion = wakeBy(today, napSince13, born, '18:40', now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'wake', at: on(20, 14, 10), cycles: 2, target: on(20, 18, 40) });
  });

  it('is the first cycle end while the nap is shorter than one cycle and that end fits', () => {
    // Given
    const now = on(20, 13, 20);

    // When
    const suggestion = wakeBy(today, napSince13, born, '18:00', now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'wake', at: on(20, 13, 35), cycles: 1 });
  });

  it('says how late bedtime gets when the last fitting cycle end passed over 5 minutes ago', () => {
    // Given
    const now = on(20, 14, 51);

    // When
    const suggestion = wakeBy(today, napSince13, born, usualBedtime, now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'late', bedtime: on(20, 19, 5), target: on(20, 19), later: 5 });
  });

  it('says how late bedtime gets when even one cycle runs past it', () => {
    // Given
    const now = on(20, 13, 10);

    // When
    const suggestion = wakeBy(today, napSince13, born, '17:00', now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'late', target: on(20, 17) });
  });

  it('reports the real lateness of a long nap, beyond the hour the shown plan moves bedtime', () => {
    // Given
    const now = on(20, 16, 30);

    // When
    const suggestion = wakeBy(today, napSince13, born, usualBedtime, now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'late', bedtime: on(20, 20, 40), later: 100 });
  });

  it('finds a later cycle end that keeps bedtime after earlier ones that add a nap and miss it', () => {
    // Given
    const threeNapDays = Array.from({ length: 10 }, (_, index) => [
      night(18 - index, [19, 0], [6, 30]),
      nap(19 - index, [9, 30], [10, 5]),
      nap(19 - index, [12, 0], [13, 10]),
      nap(19 - index, [15, 30], [16, 5]),
    ]).flat();
    const sleeps = [...threeNapDays, night(19, [19, 0], [6, 30]), nap(20, [9, 30], [10, 5])];
    const now = on(20, 13);

    // When
    const suggestion = wakeBy(sleeps, sleepTimer(on(20, 12)), born, usualBedtime, now);

    // Then
    expect(suggestion).toMatchObject({ kind: 'wake', at: on(20, 16, 5), cycles: 7 });
  });

  it('is not moved by a skip tapped before the nap, as the shown plan is not', () => {
    // Given
    const skips = [{ at: on(20, 12), start: on(20, 12, 30), end: on(20, 13, 10) }];
    const now = on(20, 14);

    // When
    const suggestion = wakeBy(today, napSince13, born, usualBedtime, now, skips);

    // Then
    expect(suggestion).toEqual(wakeBy(today, napSince13, born, usualBedtime, now));
  });
});
