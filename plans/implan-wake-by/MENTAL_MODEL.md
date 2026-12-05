# Wake-by: the picture

While a nap runs, Molly says the latest gentle moment to wake the baby that still keeps bedtime. Opt-in per child, 4–36 months, naps only.

> ⏰ Wake around 14:45 · keeps bedtime 19:00

## The idea in one diagram

```mermaid
flowchart LR
  A[Nap running<br/>started 13:00] --> B[Latest wake that<br/>keeps bedtime<br/><b>limit 14:50</b>]
  A --> C[Child's sleep cycle<br/><b>c ≈ 35 min</b>]
  B --> D{Latest cycle end<br/>≤ limit?}
  C --> D
  D -- yes --> E[Wake around 14:45<br/>end of cycle 3]
  D -- no --> F[Bedtime likely 19:25<br/>25 min later]
```

Two numbers, computed separately, then combined: **how late** waking may be (from the day plan) and **when waking is gentle** (from the cycle).

## On a timeline

```
13:00          13:35          14:10          14:45  14:50
  |--- cycle 1 ---|--- cycle 2 ---|--- cycle 3 ---|  limit
  nap starts                                   ↑
                                         suggested wake
```

A wake between two cycle ends would land in deep sleep, so it's never suggested. If the clock has passed the last cycle end before the limit by more than 5 min, the line switches to "bedtime will likely move".

## How late may the nap go (the limit)

```mermaid
flowchart TB
  S[Try nap ends from now<br/>every 5 min] --> P[Plan the rest of the day<br/>from that wake: planFrom]
  P --> Q[Bedtime start,<br/>no +60 min clamp]
  Q --> R{≤ bedtime to keep?}
  R -- keep the latest yes --> L[limit]
```

- **Bedtime to keep** is the usual bedtime, or a fixed time the parent set.
- **Every step is tried.** Waking earlier can fit one more nap, which can push bedtime *later*, so "shorter nap = earlier bedtime" is not assumed.
- **No clamp.** The shown plan never moves bedtime more than 60 min past the usual one. Here that would hide the lateness, so the clamp is off.

## How long is a cycle

Nap lengths bunch around whole cycles: one cycle, two, three.

```
naps (min):  33 36 34   69 72   104 107
             └ 1×35 ┘   └2×35┘  └ 3×35 ┘   → c ≈ 35
```

- Learned from the last 14 days' naps (15 min or more): the length whose multiples fit them best.
- A shorter length fits just as well (17.5 would fit all of them), so among near-ties the **longest** wins.
- Too few naps → an age default. The line's detail then says "based on age".
- The numbers (search range, defaults) are sourced before being fixed.

## Where it shows

```
        ( ring )

 ⏰ Wake around 14:45 · keeps bedtime 19:00     ← new, tap for detail
 ◌ Nap 3 likely 16:10            in 2h 05m      ← window row, as today
    Bedtime 19:00
    Estimate · not medical advice
 [Sleep] [Feed] [Diaper] [Med]
```

Tap shows: `Cycle about 35 min, from 12 naps` (or `based on age`) and `Estimate · not medical advice`.

Not shown: setting off, no nap running, the night sleep, under 4 months or from 36 months, widgets, lock-screen notification, Tomorrow forecast.

## The setting

Child screen, next to Solid food:

- **Suggest wake time**: off by default.
- **Bedtime to keep**: `Usual (19:00)` or a fixed time (±15 min).

Per phone and per child, like the other child settings. Nothing goes to Baby Buddy.

## Where the code lives

```mermaid
flowchart LR
  subgraph core [packages/core]
    NS[next-sleep.ts<br/>nap-end helper,<br/>late-clamp option]
    DP[day-plan.ts<br/>planFrom, planBedtime]
    SC[sleep-cycle.ts<br/>sleepCycle]
    WB[wake-by.ts<br/>wakeBy]
    CH[children.ts<br/>suggestWake, keepBedtime]
  end
  subgraph app [apps/molly]
    M[features/wake-by/model.ts<br/>texts]
    L[WakeByLine.tsx]
    D[dashboard index.tsx]
    S[child screen]
  end
  NS --> WB
  DP --> WB
  SC --> WB
  WB --> M --> L --> D
  CH --> S
  CH --> D
```

Pure logic in core (unit-tested), thin UI in the app (Playwright and manual look).

## Honest limits

- Molly can't see sleep stages. The cycle is guessed from logged nap lengths.
- That babies wake more easily at a cycle end is the premise; the research step checks it.
- It's a suggestion, never an instruction.
