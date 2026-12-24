# Plan 041 — Recover the Supply trail when an area disappears

## Summary

- Priority: P2
- Effort: M
- Risk: MED
- Depends on: 040 first for the shared browser smoke
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

After sync, Supply can show a Factory heading over an empty area calculation and hide actual shortages.

## Current state

app/components/ResourceSupplyView.tsx retains trail module IDs after modules change. Missing areas get a Factory label but area filters and contract suppression remain. app/helpers/resource-supply/supply-diagnosis.ts then reports local zeros. In recorded Baseline inspect Steel in Steel #1, remove zone 21 and its memberships and sync. The stale scope shows 0/0 instead of factory demand and supply.

## Outcome and scope

Reconcile the trail against settled modules. Keep the selected resource in Factory scope when its area has gone, retain valid history and Back behavior, remove invalid steps and avoid duplicate breadcrumbs. Preserve area scope during pending refreshes and for valid areas. Use existing navigation.

## Acceptance and risks

Extend the existing Supply flow in tests/browser.smoke.mjs with a real area disappearing after sync. Compare with a fresh Factory inspection and check Back, remaining areas and ordinary sync. Run affected checks and headless smoke. Do not discard usable history during transient loading.
