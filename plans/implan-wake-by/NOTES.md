# Notes: wake-by suggestion

## Verified in the code (develop @ 2658448)

- `sleepContext` (`packages/core/src/next-sleep.ts`): with a running timer it builds `before` (awake context at the nap's start), returns null if the running sleep is the night (`isNight`), then sets `anchor = max(start + usualNapLength(before.pastDays, before.slot, 45), now)`, `slot + 1`, the nap's minutes in `naps` and `earlier = shortNapsEarlier(...)`. The wake-by scan needs the same with any `anchor`.
- `predictSleep` clamps bedtime between `earliest` (usual bedtime − 60, only when the nap count ended the day) and `latest` (usual bedtime + `bedtimeWithin` 60, once `bedtimeLearned`). Only `latest` must be skipped for wake-by.
- `planFrom(context, skips, now)` chains naps to bedtime; never empty, always ends in bedtime. Skips apply only if tapped after `context.anchor`.
- The bedtime shown is the bedtime window's **start** (`ring.ts:184`, `clockText(sleep.start)`).
- `rhythm.bedtime` is minutes past midnight: the learned usual bedtime, or "Day ends" until learned (`day-rhythm.ts`).
- The forecast ages are 6 weeks–36 months (`sleepGuide` returns null outside).
- "Plan's bedtime" is computed in three places: `app/(main)/index.tsx:181` (`bedtimeOf`), `widget/model.ts:620`, `features/tomorrow/model.ts:86`.
- `ChildPrefs` (`packages/core/src/children.ts`) has opt-in booleans `vitaminDReminder`, `solids`; missing stored fields fall back to `defaultChildPrefs`. Child screen toggles live in `app/(main)/child/[id]/index.tsx` (Solid food `ToggleRow`).
- Live dashboard renders `WindowRow` above `Tiles` in `app/(main)/index.tsx` (~line 1340). The screen is ~1470 lines.
- `development/sources.ts` + `pnpm check:sources` is how the age guide tracks its sources.

## Decisions (from planning, 2026-12-05)

- Target bedtime: the usual bedtime (`rhythm.bedtime`) by default; optionally a fixed time in the setting.
- Minimum age 4 months (young babies' naps follow feeds and vary too much for a cycle estimate); up to 36 months.
- A cycle end counts for 5 min after it passes; never below one cycle.
- Placement: own line above the window row; tap expands detail in place.
- Cycle search range and age defaults: researched and sourced first (step 1), not picked from memory.
- Compare against the bedtime start without the late clamp; scan every 5-min step (bedtime is not monotonic in the wake).

## Decisions (implementation, 2026-12-05)

- **Cycle ends are tried directly**, latest first (each planned with `napEndingAt` + unclamped `planFrom`), instead of first finding a 5-min-grid `limit` and then the last cycle end before it. Same answer when bedtime grows with the wake; correct also when it doesn't (an earlier wake that adds a nap: the test fixture's 13:45 → bedtime 19:15 misses, 16:05 → 18:40 fits). Fewer plans built too (one per cycle end instead of one per 5 min).
- **Late**: bedtime if woken at the next 5-min mark, but never below one cycle (`max(next mark, start + cycle)`), so "Bedtime likely" matches the earliest wake the suggestion would ever give. `later` is never below 0.
- **Skips**: passed through to `planFrom`; a skip tapped before the nap's wake doesn't apply (as in the shown plan while a nap runs).
- Core API: `runningNap` (start + awake context, null at night) and `napEndingAt(nap, wakeAt)` in `next-sleep.ts`; `planBedtime` in `day-plan.ts`; `predictSleep`/`planFrom` take `{ clampLate }`.

## Sources

Researched 2026-12-05. Cycle lengths are almost all measured at **night** (EEG/PSG or actigraphy); no study found measured cycle length within daytime naps, so naps are assumed to cycle like night sleep at the same age.

| Source | What it says | Age |
| --- | --- | --- |
| Stern et al., "Sleep cycle characteristics in infants", *Pediatrics* 1969;43(1):65 ([AAP](https://publications.aap.org/pediatrics/article-abstract/43/1/65/44911/SLEEP-CYCLE-CHARACTERISTICS-IN-INFANTS)) | Quiet–active sleep cycle 47 min at term, 49 min at 3 months, 50 min at 8 months (PSG, night) | 0–8 mo |
| Jenni, Borbély, Achermann, *Am J Physiol Regul Integr Comp Physiol* 2004;286:R528 (doi:10.1152/ajpregu.00503.2003), as cited by Lopp 2017 | NREM/REM cycle about 55 min in infants; 57.5 ± 2.4 min at 9 months (EEG, night) | 2–9 mo |
| "Charting infant sleep cycle development using actigraphy", *Sleep* 2026 (doi:10.1093/sleep/zsag161, [PMC13658273](https://pmc.ncbi.nlm.nih.gov/articles/PMC13658273)) | Activity cycles ~60 min at 3 months, lengthening ~10 min from 3 to 12 months; 50–70 min oscillations at 6 and 12 months in 75–78 % of infants (152 infants; actigraphy, not sleep stages) | 3–12 mo |
| American Thoracic Society, "A night at a glance" ([thoracic.org](https://www.thoracic.org/professionals/clinical-resources/sleep/sleep-fragments/a-night-at-a-glance.php)) | Infant cycles 40–50 min, about 60 min by 18–24 months, 90 min by 5 years | 0–5 y |
| Lopp et al., "Developmental Changes in Ultradian Sleep Cycles across Early Childhood", *J Biol Rhythms* 2017;32(1):64 ([PMC5584621](https://pmc.ncbi.nlm.nih.gov/articles/PMC5584621)) | 71 ± 2.5 min at 2.8 y, 79 ± 3.5 min at 5.9 y (EEG, night, N = 8, preliminary) | 2.5–6 y |
| Tassi & Muzet, "Sleep inertia", *Sleep Med Rev* 2000;4(4):341 ([PubMed 12531174](https://pubmed.ncbi.nlm.nih.gov/12531174/)) | Waking from slow-wave sleep gives more sleep inertia than from stage 1–2 or REM (adults) | adult |
| Horne et al., "Effects of prematurity on arousal from sleep in the newborn infant", *Pediatr Res* 2000 ([PubMed 10759153](https://pubmed.ncbi.nlm.nih.gov/10759153/)) | In term infants the arousal threshold is significantly higher in quiet sleep than in active sleep (2–3 weeks and 2–3 months) | 0–3 mo |

**Premise.** Indirect support only: deep (quiet / slow-wave) sleep is harder to wake from and gives more grogginess, and a cycle ends in lighter sleep. No study tests "waking a napping baby at a cycle end" directly. Enough for an opt-in "around" suggestion that says it's an estimate; not enough for stronger copy.

### Fixed (`CYCLE_TUNING`)

- **Age defaults** (minutes, from the age at the nap's start): 4–8 months **50** (Stern 49–50); 9–17 months **55** (Jenni 57.5 at 9 mo, ATS 40–50 → 60); 18–23 months **60** (ATS "about 60 by 18–24 months"); 24–35 months **65** (between ATS 60 and Lopp 71 at 2.8 y).
- **Search range**: 30–75 min. Lower: shortest measured infant cycles (~40) with room for noisy logs; upper: Lopp's 71 at 2.8 y plus margin. Molly's choice inside the sources' spread.
- **Minimum naps to learn**: 6 (Molly's choice: about two days of naps, so one odd nap doesn't set the cycle).
- **Tie band**: 0.02 of the score (Molly's choice; score = mean distance to the nearest whole multiple as a share of the cycle, 0–0.5). Applied to whole multiples of the best-scoring length only (the longest within the band wins), not to every length: a band over all lengths picked 36 over 35 for ±2 min noise, since the normalised score slightly favours longer lengths.
- **No clear fit**: best score over 0.15 → the age default (Molly's choice; naps spread at random score about 0.25 for every length, a 35-min cycle with ±3 min noise about 0.06). Added in step 7: without it, naps with no cycle structure learned the range floor (30 min) for a 10-month-old.
- Naps counted: 15 min or more (`catnapUnder`), last 14 days (`historyAt`).

## Replay (step 7)

- `pnpm replay:naps` now ends with the cycle `wakeBy` would use per planned day and its min / median / max over the learned days.
- Made-up check (`day-fixtures` "10 months", seed 1, 28 days; its nap lengths have no cycle structure): before the fit threshold every day learned 30 min (the range floor); after, 24 of 27 days use the age default (55) and 3 learn 49–50. That's what the threshold is for, not a tuning target.
- Real logs: not on this machine (never committed). Developer to run `pnpm replay:naps <sleeps.json> <birth>` and note here, without personal data, whether the learned cycle looks plausible.

## Cleanup sweep (planning)

- Remove: nothing. The feature adds a line; it replaces no behaviour.
- Refactor first (step 2): `planBedtime` replaces three copies of "last sleep if bedtime" (see above). The running branch of `sleepContext` split so the nap's end can be given. `predictSleep` late-clamp option.
- Spotted, not in scope: `app/(main)/index.tsx` is ~1470 lines; the new line goes in `features/wake-by/` to avoid growing it further.

## Cleanup sweep (wrap-up)

- Removed in step 2: the three "plan's bedtime" copies (now `planBedtime`). No other references left (grep for `at(-1)?.kind === 'bedtime'` and `find(... kind === 'bedtime')` in app and core).
- Kept: `accuracySummary` in `replay.ts` finds a bedtime among started sleeps, not a plan's last; not the same thing.
- No flags, TODOs or debug code in the diff.
- Spotted, not in scope: `e2e/tests/running.spec.ts` "−5 and Done move a running feed's start" fails when run just after the default Day ends (19:00): the dashboard is on the night window and the feed from before 19:00 isn't on the ring. Needs `napWindow: ALL_DAY` like its neighbours. Unrelated to wake-by. Spotted, not in scope: `app/(main)/index.tsx` still ~1470 lines.

## Open

- Later (not this plan): the lock-screen notification; the same idea for the morning wake in the Tomorrow forecast.
