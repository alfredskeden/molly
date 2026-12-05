import { describe, expect, it } from 'vitest';

import { sleep } from '../test/fixtures';
import type { PastDay } from './day-window';
import { sleepCycle } from './sleep-cycle';

/** Eight months old on 20 September 2026. */
const born = '2026-01-10';
const at = new Date(2026, 8, 20, 13);

/** One past day holding naps of these lengths (minutes), each starting at 09:00 on its own day. */
const daysWith = (...lengths: number[]): PastDay[] =>
  lengths.map((minutes, index) => {
    const start = new Date(2026, 8, 1 + index, 9);
    const end = new Date(start.getTime() + minutes * 60 * 1000);
    return { wake: new Date(2026, 8, 1 + index, 6), naps: [sleep({ start: start.toISOString(), end: end.toISOString(), nap: true })], bedtime: null };
  });

describe('sleepCycle', () => {
  it('is the age default without naps', () => {
    // Given
    const pastDays: PastDay[] = [];

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle).toEqual({ minutes: 50, source: 'age', naps: 0 });
  });

  it('is the age default with fewer naps than it needs to learn', () => {
    // Given
    const pastDays = daysWith(35, 70, 35, 105, 70);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle).toEqual({ minutes: 50, source: 'age', naps: 5 });
  });

  it('is learned from naps that sit on whole multiples of one length', () => {
    // Given
    const pastDays = daysWith(33, 37, 34, 36, 68, 72, 103, 107);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle).toEqual({ minutes: 35, source: 'learned', naps: 8 });
  });

  it('is the age default when no length fits the naps clearly', () => {
    // Given
    const pastDays = daysWith(92, 56, 97, 54, 65, 83, 69, 77, 41, 62);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle).toEqual({ minutes: 50, source: 'age', naps: 10 });
  });

  it('takes the longer length when a length and its half fit the naps equally', () => {
    // Given
    const pastDays = daysWith(60, 120, 60, 120, 60, 120);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle.minutes).toBe(60);
  });

  it('leaves out sleeps under 15 minutes', () => {
    // Given
    const pastDays = daysWith(35, 70, 105, 35, 70, 105, 10, 12, 14);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle).toEqual({ minutes: 35, source: 'learned', naps: 6 });
  });

  it.each([
    ['short naps', [28, 27, 29, 28, 27, 29], 30],
    ['long naps', [150, 152, 148, 150, 151, 149], 75],
  ])('stays inside 30–75 minutes for %s', (_case, lengths, expected) => {
    // Given
    const pastDays = daysWith(...lengths);

    // When
    const cycle = sleepCycle(pastDays, born, at);

    // Then
    expect(cycle.minutes).toBe(expected);
  });

  it.each([
    ['2026-05-20', 50],
    ['2025-12-21', 50],
    ['2025-12-20', 55],
    ['2025-03-20', 60],
    ['2024-09-20', 65],
    ['2023-09-21', 65],
  ])('is the age default for a child born %s', (birthDate, expected) => {
    // Given
    const pastDays: PastDay[] = [];

    // When
    const cycle = sleepCycle(pastDays, birthDate, at);

    // Then
    expect(cycle.minutes).toBe(expected);
  });
});
