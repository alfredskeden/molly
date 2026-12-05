// The wake-by line's words (issue #64, plans/implan-wake-by). Plain in every theme, like the window
// row under it; times and the disclaimer are never themed.

import { clockText, type WakeBy } from '@molly/core';

export type WakeByText = {
  /** `Wake around 14:45 · keeps bedtime 19:00` or `Bedtime likely 19:25 · 25 min later`. */
  line: string;
  /** Shown under the line once tapped: where the numbers come from, then the disclaimer. */
  detail: string[];
  /** The line for screen readers, in full words. */
  spoken: string;
};

/** The line for a suggestion. `months` is the child's age (named when the cycle is the age default), `fixed` whether the bedtime kept was set by hand. */
export function wakeByText(wakeBy: WakeBy, { months, fixed }: { months: number; fixed: boolean }): WakeByText {
  const target = clockText(wakeBy.target);
  const { minutes, source, naps } = wakeBy.cycle;
  const from = source === 'learned' ? `from ${naps} ${naps === 1 ? 'nap' : 'naps'}` : `based on age (${months} ${months === 1 ? 'month' : 'months'})`;
  const kept = fixed ? `bedtime set ${target}` : `usual bedtime ${target}`;
  const detail = [`Cycle about ${minutes} min, ${from} · ${kept}`, 'Estimate · not medical advice'];
  if (wakeBy.kind === 'wake') {
    const at = clockText(wakeBy.at);
    return { line: `Wake around ${at} · keeps bedtime ${target}`, detail, spoken: `Wake around ${at} to keep bedtime at ${target}.` };
  }
  const bedtime = clockText(wakeBy.bedtime);
  if (wakeBy.later <= 0) return { line: `Bedtime likely ${bedtime}`, detail, spoken: `Bedtime will likely be ${bedtime}.` };
  return {
    line: `Bedtime likely ${bedtime} · ${wakeBy.later} min later`,
    detail,
    spoken: `Bedtime will likely be ${bedtime}, ${wakeBy.later} minutes later than ${target}.`,
  };
}
