import type { WakeBy } from '@molly/core';
import { describe, expect, it } from 'vitest';

import { wakeByText } from './model';

const on = (hours: number, minutes = 0) => new Date(2026, 8, 20, hours, minutes);
const learned = { minutes: 35, source: 'learned' as const, naps: 12 };
const byAge = { minutes: 50, source: 'age' as const, naps: 2 };
const wake: WakeBy = { kind: 'wake', at: on(14, 45), cycles: 3, bedtime: on(18, 55), target: on(19), cycle: learned };
const late: WakeBy = { kind: 'late', bedtime: on(19, 25), target: on(19), later: 25, cycle: learned };

describe('the wake-by line', () => {
  it('says when to wake and which bedtime that keeps', () => {
    // When
    const text = wakeByText(wake, { months: 8, fixed: false });

    // Then
    expect(text.line).toBe('Wake around 14:45 · keeps bedtime 19:00');
  });

  it('says how late bedtime gets when no cycle end keeps it', () => {
    // When
    const text = wakeByText(late, { months: 8, fixed: false });

    // Then
    expect(text.line).toBe('Bedtime likely 19:25 · 25 min later');
  });

  it('leaves out the minutes when bedtime is not later after all', () => {
    // When
    const text = wakeByText({ ...late, bedtime: on(19), later: 0 }, { months: 8, fixed: false });

    // Then
    expect(text.line).toBe('Bedtime likely 19:00');
  });
});

describe('the wake-by detail', () => {
  it('names a learned cycle, the usual bedtime and the disclaimer', () => {
    // When
    const text = wakeByText(wake, { months: 8, fixed: false });

    // Then
    expect(text.detail).toEqual(['Cycle about 35 min, from 12 naps · usual bedtime 19:00', 'Estimate · not medical advice']);
  });

  it('names a cycle from the age and the bedtime set for the child', () => {
    // When
    const text = wakeByText({ ...wake, cycle: byAge, target: on(18, 45) }, { months: 5, fixed: true });

    // Then
    expect(text.detail).toEqual(['Cycle about 50 min, based on age (5 months) · bedtime set 18:45', 'Estimate · not medical advice']);
  });

  it('says one nap, not one naps', () => {
    // When
    const text = wakeByText({ ...wake, cycle: { ...learned, naps: 1 } }, { months: 8, fixed: false });

    // Then
    expect(text.detail[0]).toBe('Cycle about 35 min, from 1 nap · usual bedtime 19:00');
  });
});

describe('the spoken wake-by line', () => {
  it('says the wake in full words', () => {
    // When
    const text = wakeByText(wake, { months: 8, fixed: false });

    // Then
    expect(text.spoken).toBe('Wake around 14:45 to keep bedtime at 19:00.');
  });

  it('says the lateness in full words', () => {
    // When
    const text = wakeByText(late, { months: 8, fixed: false });

    // Then
    expect(text.spoken).toBe('Bedtime will likely be 19:25, 25 minutes later than 19:00.');
  });
});
