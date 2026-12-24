# Plan 046 — Route shared cargo through ships that can sail

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: 036 for shared cargo allocation
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Adding a ship with no fuel can cut actual sustained deliveries in half even with enough working transport.

## Current state

In app/helpers/world-mines/calculate-world-mines.ts NotEnoughFuel without Unity still participates in the initial split before its deliveries are cleared. In calculate-world-mines.test.ts add a second equal route to a 432 sulfur mine, give one ship NotEnoughFuel, fuelQuantity 0 and canUseUnityForFuel false. Only 216 arrives instead of 432.

## Outcome and scope

Allocate sustained production and eligible buffered pickups to working ships first. Retain current fuel pressure for uncovered blocked voyages, including the existing single blocked 36 hydrogen case. Avoid charging twice for shipments fully handled elsewhere. Preserve Unity fallback, partial fuel, route caps and blocked statuses.

## Acceptance and risks

Pin the 432 case with one capable ship, checking fuel against that ship alone, and cover insufficient working capacity and all-blocked demand. With one working single-module ship and a blocked eight-module ship, no stock and output 432, expect 300 delivered and hydrogen of 200 plus 11 for the residual 132. For a balanced target of 100, the single working ship covers it alone. Check world-mine-planning.ts and world-mine-factory.test.ts. Verify mixed stock, Unity eligibility, balanced and unrestricted operation. Run world-mines and affected recorded factory checks. Preserve 036 pickup behavior.
