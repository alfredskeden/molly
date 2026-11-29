# Tomorrow peek: the picture

## In one line

At night, the parent can look at tomorrow: the same day plan Molly shows during the day, started from a made-up morning wake instead of a real one. Nothing is saved.

## What the parent sees

```mermaid
flowchart LR
    N["Live night ring<br/>row: Tomorrow ›<br/>(Today › once up in the morning)"] -- tap --> F["Forecast<br/>‹ Tonight · Tomorrow · Sat 29 Nov"]
    F -- "‹ Tonight / back" --> N
    F -- "morning starts" --> D["Live day ring<br/>(today's real plan)"]
    F -- "tap a nap" --> P["Detail, read-only<br/>Today (or Yesterday) · Usually · Later"]
    P -- close --> F
```

On the forecast:

- A day ring with only faint, dashed likely sleeps, labelled with clock times. Nothing logged on it.
- Under it: `− 15 · Assuming wake at 06:45 (usual) · + 15`, the "estimate · not medical advice" line, and a warning when the wake is far outside the usual mornings.
- No tiles: there is nothing to log on a forecast.

## Where it shows

Only on the **live night**. Not in the evening before bedtime, not on past rings, not outside 6 weeks–36 months, never in widgets or the lock-screen notification.

It says **Tomorrow** even at 02:00; the date line under it says which day. Once the baby is up in the early morning (the real wake is used), it says **Today**: that day is already starting.

## How the plan is made

```mermaid
flowchart TB
    subgraph today["Today (existing)"]
        A1["sleepContext<br/>last real wake, naps so far, skips"] --> C["planFrom<br/>chain: nap → nap → bedtime"]
    end
    subgraph tomorrow["Tomorrow (new)"]
        W["tomorrowWake<br/>real wake if up, else usual / Day starts"] --> S["± 15 min steps"]
        S --> A2["made-up start<br/>wake = S, nap 1 next,<br/>no naps, no skips"]
        A2 --> C
    end
    H["historyAt<br/>past 14 days, counted from the wake"] --> A1
    H --> A2
```

One chain, two starting points. That is why tomorrow's windows are as wide as today's would be: they come from the same `predictSleep` steps.

## The assumed wake

| Situation | Wake | Says |
| --- | --- | --- |
| Baby already up in the early morning (ring still night) | the real wake | `(awake)` |
| Wake learned (3+ days) | usual wake | `(usual)` |
| Not learned yet, or under 3 months | Day starts | `(Day starts)` |
| Usual wake passed, baby still asleep | next quarter hour | no brackets |

First match wins. A night waking (say 03:10) is never taken as the wake. Starting from the real wake means the forecast is what today's plan will show once the day starts: no jump at the hand-over.

Steppers move it 15 min at a time, with no limit. Outside the morning range the app would accept as a wake, a line says the forecast is likely off. Close and reopen: back to the default.

## What does *not* carry over from today

- **Skips**: tomorrow has its usual naps.
- **Short naps**: they don't pull tomorrow's bedtime earlier.

What *does* count: today's finished day is part of the history, whether it's 22:00 or 02:00.

## Nothing is stored

The wake offset is screen state. No Baby Buddy writes, no settings, no cache. It disappears when the forecast closes, the app comes back after a minute away, the child switches, or the morning starts.

## Where the code lives

| Piece | File |
| --- | --- |
| Shared chain and history | `packages/core/src/day-plan.ts` (`planFrom`), `next-sleep.ts` (`historyAt`) |
| Tomorrow's wake, plan, range check | `packages/core/src/tomorrow.ts` |
| Ring labels, detail's "day" | `packages/core/src/ring.ts`, `likely-detail.ts` |
| What the forecast shows | `apps/molly/src/features/tomorrow/model.ts` |
| Open, close, step | `apps/molly/src/features/tomorrow/use-tomorrow.ts` |
| Wiring | `apps/molly/src/app/(main)/index.tsx`, `features/dashboard/Pager.tsx` |
