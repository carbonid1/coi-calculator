# Plan 051 — Reuse invariant demand calculations across propagation passes

## Summary

- Priority: P2
- Effort: M
- Risk: MED
- Depends on: 047
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

The worker repeatedly resolves the same resource scope and capacity while searching for feasible production.

## Current state

In app/helpers/calculate/calculate.ts, propagateAdditionalDemand partially precomputes demandPropagationLines, then getOutputDemandRatio reconstructs module keys and repeats scope, fallback capacity and fixed-demand lookups. A Node replay of next hit the global demand calculation over 96 million times. Propagation and output demand were among the hottest functions in the CPU profile.

## Outcome and scope

Hoist line and resource facts that are genuinely constant within one calculateNetCore call. Reuse the existing propagation setup where possible. Always read live consumption, production, reservations and capacity after every change and restore. Keep the order, side effects of flow creation, floating-point operations, pass counts and all demand decisions. Do not cache dynamic ratios or retain mutable flow references across rollbacks.

## Acceptance and risks

Measure the incremental benefit on the recorded presets after 047. Compare complete results including ordered flow maps, sets and blockers for both presets. Verify local versus global supply, restricted inputs, fallback and shared capacity with affected Vitest, recorded factory and processing chains. Keep only simplifications with measurable benefit. Check all callers of getOutputDemandRatio, including initial allocation outside propagation. Use the normalized unfiltered tests/fixtures/factory.json.gz through deriveCalculatorModel and calculateFactoryCalculation(model.factoryCalculationInput) for baseline and next. Compare complete results with map and set entries in order.
