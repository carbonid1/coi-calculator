# Plan 039 — Show the focused Unity cost in Contracts

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Contracts and the Unity budget disagree on monthly spending after a focus upgrade.

## Current state

app/components/ContractsView.tsx totals the raw fixed and variable costs. app/calculator.tsx supplies focusBonuses.contractsUnityCost to app/db/unity.ts for the budget. The signed budget example in tests/factory.smoke.test.ts discounts 0.354 to 0.2655 at −25%. The browser replay already exercises full-throttle titanium imports.

## Outcome and scope

Make each existing monthly total reflect the same effective cost as the Unity budget. Reuse the budget entry or the same calculation including zero. Preserve the base deal terms, volume, other bonuses, layout and precision conventions.

## Acceptance and risks

Exercise nonzero focus in the recorded Contracts flow in tests/browser.smoke.mjs, showing agreement with the budget. Check zero-focus and inactive behavior. Run affected checks and the headless browser smoke. Watch for applying the discount twice.
