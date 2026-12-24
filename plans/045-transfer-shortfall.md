# Plan 045 — Count fixed pooled transfer shortages once

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: 035 for target pump allocation and common solver files
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A fixed demand of 6 with 2 available is reported as 10 consumed and 8 missing. This doubles the real shortage.

## Current state

app/helpers/calculate-linked-modules/calculate-linked-modules.ts adds the shortfall to the final source request. app/helpers/factory-calculation/factory-calculation.ts removes only delivered transfers. In factory-calculation-steam.test.ts give pooled Copper one module-demand-capped seaWater pump of 2, pooled Steel no recipes and fixedDemands of 6 seaWater. Connect Copper to Steel with produce-to-demand.

## Outcome and scope

Count unmet fixed demand once where the pooled target already books it. Keep genuine pressure for constrained consumers that throttle, transfer requested and delivered quantities, boundary accounting, multi-source priorities, and the local pump behavior from 035. Align the factory flow views and resource diagnosis.

## Acceptance and risks

First reproduce production 2, consumption 10, net −8. Expect 2, 6, −4 after the fix with requested 6 and delivered 2. Verify zero and met loads, plus throttled consumers and other linked-module cases. Run affected tests including factory and processing recordings. Avoid subtracting every unmet request blindly.
