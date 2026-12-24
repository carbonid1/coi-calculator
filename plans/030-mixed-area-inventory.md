# Plan 030 — Retain housing and computing in mixed and Default areas

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Moving a building between logistics areas can reduce the modeled factory’s capacity even when the building remains active. A single Housing III in the recorded Computing area can remove all 369 racks from the plan.

## Current state

In `app/helpers/calculator-model/derive-calculator-model.ts`, the Default, nuclear, space station, population and computing branches are mutually exclusive. `app/helpers/module-capabilities/module-capabilities.ts` permits several capabilities together. `app/helpers/computing-entity-sync/computing-entity-sync.ts` requires a zone even for a global count. `app/helpers/population-entity-sync/population-entity-sync.ts` and `apply-settlement-state.ts` use exact zone membership without the unnamed-area fallback in `app/helpers/live-area-modules/live-area-modules.ts`.

## Outcome and scope

Preserve the configured area when applying population and computing behavior. Respect the existing Default ownership rule for buildings with no named zone, including running racks, housing and resident allocation. Keep single-purpose plans, physical counts and unrelated specialized capability behavior intact. Overlapping named zones and new game mechanics are outside scope.

## Acceptance and risks

Move a running 48-rack Data Center to Population and then to Default in both area and production entities of separate Baseline replay copies. Move occupied Housing III into Computing, Nuclear and Default. Keep the 369 active racks and 7,488 housing capacity, match the global and local totals and check that preexisting lines are neither lost nor duplicated. First isolate the failure with the smallest existing model fixture. Run affected Vitest, recorded factory and processing chains, typecheck and lint. Do not update baselines to cover a discrepancy. Keep settlement housing IDs unchanged. For Default use an empty zones list. Confirm the 288 relocated residents still contribute demand at the destination, along with unchanged reactor lines and fixed hydrogen demand in Nuclear. See `createSnapshot` in `app/helpers/calculator-model/derive-calculator-model.test.ts`.
