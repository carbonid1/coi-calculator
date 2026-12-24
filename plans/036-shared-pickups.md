# Plan 036 — Reserve feasible cargo pickups from shared offshore stock

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Adding a second ship can erase a voyage and its entire fuel estimate.

## Current state

app/helpers/world-mines/calculate-world-mines.ts splits offshore stock proportionally before checking full pickup eligibility. In calculate-world-mines.test.ts use a paused sulfur mine with 19,000 buffered, no output or upkeep and two identical routes (second createWorldRoute(8, 200)), each seeing 19,000. A single ship delivers 2,400 for 200 fuel. Two see 9,500 each, below the 9,600 threshold, and deliver zero.

## Outcome and scope

Allocate the shared pool so a feasible whole pickup survives before dividing leftovers. Keep choices deterministic under route reordering. Respect each ship’s visible stock, pickup thresholds, voyage capacity, mixed cargo, manual partial departures, sustained output and finite burst estimates. No duplicated stock or fuel.

## Acceptance and risks

Pin the two-ship failure and its reverse order, check a single full voyage and sane remaining stock horizon, and verify both ships can depart with enough stock. Preserve single-ship behavior, below-threshold and mixed cargo cases, balanced and unrestricted projections. Run affected tests including world-mines and recorded factory coverage. Handle ships without fuel separately in 046.
