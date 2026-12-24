# Plan 021 — Correct offshore stock forecasts for balanced deliveries

## Summary

- Priority: P1
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Players see a finite delivery burst even when production can cover the entire balanced shipment. This also makes a real burst end too early.

## Current state

In `app/helpers/world-mines/calculate-world-mines.ts`, each depot already gets its share of sustainable production and offshore stock. In `app/helpers/world-mines/world-mine-planning.ts`, `limitWorldMineDeliveries` multiplies both delivery and sustained output by the same ratio. The extra draw then feeds `burstCyclesRemaining` in `app/calculator.tsx` and `ReservesView.tsx`. The sulfur fixture in `calculate-world-mines.test.ts` supplies 2,400 per production cycle, including 432 sustained and 1,968 from stock.

## Outcome and scope

Keep the current proportional delivery target. Cap each route’s original sustainable share at its new delivery. Sum the capped shares and use only the excess over them for the existing horizon. Preserve full-throttle allocation, mixed cargo, offshore sharing, crew, fuel and Unity charges. Leave game data unchanged.

## Acceptance and risks

First reproduce in `app/helpers/world-mines/world-mine-factory.test.ts` with 19,000 sulfur in the mine and available cargo. At a target of 100, sustained delivery is 100 and there is no finite burst. At 600, sustained delivery is 432 and the burst lasts 19,000 / 168 production cycles. Check the mixed-cargo case and the recorded factory through `pnpm test:affected`, filling any gaps with focused Vitest runs.
