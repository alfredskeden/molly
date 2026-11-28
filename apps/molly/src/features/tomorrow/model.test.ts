import type { Sleep, Timer } from '@molly/api';
import { dayRhythm, dayWindow, DEFAULT_NAP_WINDOW, type DayRhythm } from '@molly/core';
import { describe, expect, it } from 'vitest';

import { forecastDetail, tomorrowForecast, type ForecastInput } from './model';

/** Eight months old through November 2026 (made up). */
const born = '2026-03-20';
const on = (day: number, hours: number, minutes = 0) => new Date(2026, 10, day, hours, minutes);
let id = 1;
const span = (start: Date, end: Date): Sleep => ({
  id: id++,
  child: 1,
  start: start.toISOString(),
  end: end.toISOString(),
  duration: '',
  nap: false,
  notes: null,
  tags: [],
});
/** A usual day: woke 06:45, naps 09:15–10:30 and 13:30–14:45, bed 19:00 the night before. */
const usualDay = (day: number) => [span(on(day - 1, 19), on(day, 6, 45)), span(on(day, 9, 15), on(day, 10, 30)), span(on(day, 13, 30), on(day, 14, 45))];
const today = Array.from({ length: 15 }, (_, index) => usualDay(20 - index)).flat();
const sleepTimer = (start: Date): Timer => ({ id: 1, child: 1, name: 'molly:sleep', start: start.toISOString(), duration: '', user: 1 });
const bedAt1905 = sleepTimer(on(20, 19, 5));

/** What the dashboard has at `now`: the live window from the same sleeps and timer. */
function input(now: Date, sleeps: Sleep[] = today, running: Timer | null = bedAt1905, birthDate: string | null = born): ForecastInput {
  const rhythm: DayRhythm = dayRhythm(sleeps, birthDate, DEFAULT_NAP_WINDOW, now);
  const window = dayWindow({ sleep: sleeps, feeding: [], change: [], medication: [] }, running, rhythm, now);
  return { live: true, window, sleeps, running, rhythm, birthDate, now };
}

describe('whether tomorrow is offered', () => {
  it('is offered on the live night', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 22)), 0);

    // Then
    expect(forecast).not.toBeNull();
  });

  it('is not offered on the live day', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 17), today, null), 0);

    // Then
    expect(forecast).toBeNull();
  });

  it('is not offered on a past ring', () => {
    // When
    const forecast = tomorrowForecast({ ...input(on(20, 22)), live: false }, 0);

    // Then
    expect(forecast).toBeNull();
  });

  it('is not offered without an age band', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 22), today, bedAt1905, '2026-10-20'), 0);

    // Then
    expect(forecast).toBeNull();
  });
});

describe('the forecast', () => {
  it('starts from the usual wake and says so', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 22)), 0)!;

    // Then
    expect(forecast).toMatchObject({ wake: on(21, 6, 45), wakeLine: 'Assuming wake at 06:45 (usual)', offRange: false });
    expect(forecast.plan.map((sleep) => sleep.kind)).toEqual(['nap', 'nap', 'bedtime']);
  });

  it('is a day ring from the wake to the end of the bedtime window, with faint ghosts only', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 22)), 0)!;

    // Then
    expect(forecast.window).toEqual({ kind: 'day', start: on(21, 6, 45), end: forecast.plan.at(-1)!.end, wake: on(21, 6, 45), clock: false });
    expect(forecast.ghosts.map((ghost) => ghost.next)).toEqual([false, false, false]);
  });

  it('moves the wake and every window by the steps, and drops the source', () => {
    // Given
    const usual = tomorrowForecast(input(on(20, 22)), 0)!;

    // When
    const later = tomorrowForecast(input(on(20, 22)), 45)!;

    // Then
    expect(later.wakeLine).toBe('Assuming wake at 07:30');
    expect(later.plan.map((sleep, index) => sleep.start > usual.plan[index]!.start)).toEqual([true, true, true]);
  });

  it('is likely off once the wake leaves the usual mornings, and not once back', () => {
    // When
    const off = tomorrowForecast(input(on(20, 22)), 4 * 60);
    const back = tomorrowForecast(input(on(20, 22)), 3 * 60);

    // Then
    expect([off?.offRange, back?.offRange]).toEqual([true, false]);
  });

  it.each([
    ['in the evening', on(20, 22)],
    ['after midnight', on(21, 2)],
  ])('is Tomorrow %s, dated by its day', (_case, now) => {
    // When
    const forecast = tomorrowForecast(input(now), 0)!;

    // Then
    expect(forecast).toMatchObject({ title: 'Tomorrow', date: 'Sat 21 Nov', pastLabel: 'today' });
  });

  it('is Today from the real wake when the baby is up in the early morning, stepped or not', () => {
    // Given
    const sleeps = [...today, span(on(20, 19, 5), on(21, 6, 5))];

    // When
    const forecasts = [0, 15].map((offset) => tomorrowForecast(input(on(21, 6, 30), sleeps, null), offset)!);

    // Then
    expect(forecasts.map(({ title, pastLabel }) => ({ title, pastLabel }))).toEqual([
      { title: 'Today', pastLabel: 'yesterday' },
      { title: 'Today', pastLabel: 'yesterday' },
    ]);
    expect(forecasts[0]!.wakeLine).toBe('Assuming wake at 06:05 (awake)');
  });

  it('centres on Forecast, the wake and the naps and bedtime', () => {
    // When
    const forecast = tomorrowForecast(input(on(20, 22)), 0)!;

    // Then
    expect(forecast.centre).toMatchObject({ label: 'Forecast', big: '06:45', sub: `2 naps · bed ${forecast.plan.at(-1)!.start.toTimeString().slice(0, 5)}` });
  });
});

describe("a forecast sleep's detail", () => {
  it("gives the day just ended as its past day, and counts when from now", () => {
    // Given
    const now = on(20, 22);
    const sleeps = [...today.filter((entry) => !entry.start.startsWith(on(20, 13, 30).toISOString())), span(on(20, 13, 40), on(20, 14, 20))];
    const forecast = tomorrowForecast(input(now, sleeps), 0)!;

    // When
    const detail = forecastDetail(forecast, 2, now);

    // Then
    expect(detail?.yesterday).toEqual({ start: '13:40', length: '40m' });
    expect(detail?.when).toMatch(/^in /);
  });
});
