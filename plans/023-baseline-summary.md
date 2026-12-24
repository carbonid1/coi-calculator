# Plan 023 — Label an unchanged Baseline as calculated

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Every selectable preset currently gets a projected summary. Players cannot distinguish a clean sync from a forecast, and the power tooltip can show plan-only rows for an unchanged factory.

## Current state

In `app/calculator.tsx`, `hasPlannedChanges` checks `settled.model.presetId !== 'current'`. In `app/db/factory-presets.ts`, current is retired, Baseline has no layers, and next has layers. `app/helpers/calculator-model/derive-calculator-model.ts` already uses layer count plus operating overrides. `app/components/NetSummary.tsx` consumes the flag for the status and power breakdown. `tests/browser.smoke.mjs` currently expects Projected after selecting Baseline.

## Outcome and scope

Apply the model’s layer test to the settled preset in the shared factory and module summary check. Keep operating overrides, planned lines, ghosts, unplaced buildings, active count differences, requests and mismatches as independent reasons to project. Preserve the existing labels, tooltip content, calculations, preset selection and storage.

## Acceptance and risks

Check the existing browser replay for the clean Baseline and Appliances & Iron Ore. Expect Calculated for the unmodified recording after confirming no other plan signals, and Projected for the layered preset. Keep all numerical assertions. Run `pnpm test:affected`, typecheck, lint and `node --test tests/browser.smoke.mjs` headlessly. A stale result must keep its settled state. The replay normally has no power meter. Temporarily enable state.powerMeter and sync to check the measured power tooltip shows plan rows only for a projection, then return to the normal replay.
