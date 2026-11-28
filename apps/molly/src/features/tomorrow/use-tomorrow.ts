import { useCallback, useState } from 'react';

/** One tap of the wake's steppers, in minutes. */
export const WAKE_STEP = 15;

/**
 * Whether tomorrow's forecast is open, and its wake's offset in minutes (null: closed). Screen state only:
 * nothing is stored, opening starts from the assumed wake again, and it belongs to the child it was opened
 * for (a switch closes it). The dashboard closes it with the rest of "back to live" (`showLive`) and once
 * the forecast is no longer offered (`tomorrowForecast` gives null: the morning started).
 */
export function useTomorrow(childId: number) {
  const [state, setState] = useState<{ childId: number; offset: number } | null>(null);
  const offset = state && state.childId === childId ? state.offset : null;
  const open = useCallback(() => setState({ childId, offset: 0 }), [childId]);
  const close = useCallback(() => setState(null), []);
  const step = useCallback((minutes: number) => setState((current) => current && { ...current, offset: current.offset + minutes }), []);
  return { offset, open, close, step };
}
