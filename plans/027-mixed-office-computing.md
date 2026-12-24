# Plan 027 — Count computing at each Office boost rate

## Summary

- Priority: P1
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

A factory with different boosts on the same Office tier can show the wrong computing demand. Its result even depends on which recipe the solver lists last.

## Current state

In `app/helpers/building-stats/building-stats.ts`, `machineComputing.get(prototypeId)` groups all loads of one prototype, replacing the rate with the last line’s rate. `app/helpers/office-recipes/office-recipes.ts` supplies boost-specific computing requirements, and `app/db/offices.ts` sums them separately. Recorded Office III boosts 1 and 2 require 48 and 192 TFLOPS. Two active Offices should total 240 before other machines.

## Outcome and scope

Group non-speed-scaled computing by prototype and effective TFLOPS rate. Continue packing fractional loads with the same prototype and rate before rounding. Keep population speed scaling, zero demand, workers, electricity, Office definitions and solver dispatch unchanged.

## Acceptance and risks

Reproduce first using the existing Office replay in `tests/factory.smoke.test.ts`. It checks raw lines for all nine combinations but misses the solved demand. Solve just those Office lines, compare building stats with the 420 TFLOPS Office plan and the modified 840 case, and confirm order independence. Keep the shared-machine packing and distinct-prototype coverage in `app/helpers/building-stats/live-building-requirements.test.ts`. Run `pnpm test:affected`, including recorded factory coverage, typecheck and lint.
