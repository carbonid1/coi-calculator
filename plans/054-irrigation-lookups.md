# Plan 054 — Avoid serializing the same irrigation inputs throughout a solve

## Summary

- Priority: P2
- Effort: S
- Risk: MED
- Depends on: none
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Even a cached irrigation result repeatedly recalculates gross water and serializes crop definitions during a factory solve.

## Current state

app/helpers/modifiers/recipe-output.ts calls calculateFarmIrrigationRates in app/helpers/weather/calculate-farm-irrigation.ts. The weather cache lookup follows gross calculation and JSON.stringify of definitions and the farm group. A Node replay on next counted 110,592 weather lookups across 12 group objects. The irrigation function accounted for about 3.5% of samples across the recorded presets.

## Outcome and scope

Reuse equivalent inputs cheaply within the solve. Preserve forecast isolation, reuse across clones, and the bounded weather cache. Include every calculation input that can change, including definitions, schedule, tier, both multipliers and weather. Keep the gross-only path and current farm runtime behavior. Avoid unbounded retained state or relying on mutable inputs staying unchanged.

## Acceptance and risks

Measure reductions in expensive key construction and compare full factory results on both presets. Exercise differing definitions, weather, schedules and multipliers, cloned inputs, and gross water with no forecast. Run affected tests including existing recorded irrigation checks. Preserve all native arithmetic and cache invalidation. Any new identity-only shortcut must be limited to one synchronous solve. Preserve existing cross-solve cache behavior without introducing new immutability assumptions. Exercise the native climate and crop rotations cases. Use the normalized unfiltered tests/fixtures/factory.json.gz through deriveCalculatorModel and calculateFactoryCalculation(model.factoryCalculationInput) for baseline and next. Compare complete results with map and set entries in order.
