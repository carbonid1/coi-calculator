# Plan 035 — Use local pump capacity before importing the balance

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Overstated demand runs two sets of pumps and inflates factory supply and resource costs.

## Current state

app/helpers/factory-calculation/factory-calculation.ts credits full probes to the target, calculate-linked-modules.ts computes target requirements from those runs, and calculate.ts sizes module-demand-capped sources again at settlement. In factory-calculation-steam.test.ts use pooled Copper and Steel pumps of 6 seaWater each, a produce-to-demand link from Copper, Steel converting 10 seaWater to 10 water balanced by output and demand 6 water. The factory pumps 10 and uses 6.

## Outcome and scope

Prefer eligible target pumps for local use and request only the unmet amount across links. Reconcile actual arrivals and local output exactly once, including partial and zero capacity. Preserve ordinary local Steam, allocation priorities, non-pooled boundaries and the shortage signal for throttled demand. Limit work to this allocation problem.

## Acceptance and risks

First pin the small regression. With local capacity 6 expect 6 local, 0 transferred and net 0. With 2 local and enough remote expect 2 local and 4 transferred. Check insufficient and absent capacity too. In recorded Baseline give Steel #1 a working copy of Copper’s OceanWaterPumping2x under a unique recipe id. Its roughly 37.84 use currently gets pumped locally and delivered again. Verify the duplicate disappears and run factory and processing smoke coverage.
