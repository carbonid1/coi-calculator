# Plan 042 — Show blocked shipping in the world mine summary

## Summary

- Priority: P2
- Effort: S
- Risk: MED
- Depends on: 041 for browser smoke and 046 for final shipping eligibility
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A green Running row can hide a blocked dock that delivers nothing.

## Current state

app/components/WorldMinesView.tsx groupState checks a few unanimous statuses then returns Running. app/helpers/world-mines/calculate-world-mines.ts also excludes CannotLeave, NoCargoCapacity, NoModulesBuilt, UnknownJourney and UnknownFuel. A working sulfur mine with its only dock blocked reproduces the mismatch.

## Outcome and scope

Use shipping eligibility consistent with the solver in the existing group label and tone. Show the specific blocker when shared, such as Dock blocked, and a concise blocked label for mixed reasons. A mixed ship needs usable pickup capacity for the product shown. An enabled import of a different product cannot substitute for a disabled module. Ignore paused siblings when evaluating enabled routes. Preserve paused mine, no depot, active counts, waiting for cargo and any eligible ship including Unity fuel fallback.

## Acceptance and risks

Exercise dockBlocked on the sulfur route in tests/browser.smoke.mjs, check recovery on sync, and verify mixed blocked/available and paused siblings. Ensure an eligible zero-stock route remains eligible. Run affected checks and headless smoke.
