# Plan 047 — Check only relevant flows during solver retries

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

The Appliances & Iron Ore preset waits for hundreds of thousands of shortage checks before a new plan appears.

## Current state

In app/helpers/calculate/calculate.ts, allocationIntroducedDeficit and hasNewDeficit rebuild unions of all keys, then repeatedly search restriction sets. A Node 24 replay of tests/fixtures/factory.json.gz on next recorded 433,124 probes with 81,064,044 candidate global entries. Of 72,482,880 entries after restoring the same checkpoint, only 3,484,668 keys were marked changed. app/helpers/calculate/allocation-map.ts already tracks changes to support rollback.

## Outcome and scope

Use existing mutation information when it provably describes the exact baseline and avoid repeated checks of irrelevant module keys. Retain complete comparison on unmatched checkpoints, deletions, clears or uncertain tracking. Keep all arithmetic, iteration policy, tolerances, route priority, slack, planned exceptions, deferred demand, and blocker order intact. Leave propagation itself for 051.

## Acceptance and risks

Measure comparable before/after work and solve time. Require identical full baseline and next factory results including maps, sets, quantities and diagnostics. Exercise rollback with mutable entries, added keys, baseline changes and deletion or clearing. Run affected Vitest, recorded factory and processing chains. A missed mutation must never let a disallowed route run. Restrict changed-key traversal to the boolean guard. Verify eligibility before restore and after switching or invalidating checkpoints. Keep findBlockingResources in its original order for ties. Use the normalized unfiltered tests/fixtures/factory.json.gz through deriveCalculatorModel and calculateFactoryCalculation(model.factoryCalculationInput) for baseline and next. Compare complete results with map and set entries in order.
