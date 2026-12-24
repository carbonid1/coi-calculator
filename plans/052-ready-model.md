# Plan 052 — Derive the calculator model once saved settings are ready

## Summary

- Priority: P2
- Effort: S
- Risk: MED
- Depends on: 049
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Page rendering and hydration each build a throwaway factory model before the browser has read its saved preset or pump assignments.

## Current state

app/calculator.tsx derives latestModel before the ready check at useFactoryCalculation. useFactoryPreset and the assignment effect restore settings on animation frames. Until then the only needed model output is the pump claim ID list. app/helpers/calculator-model/derive-calculator-model.ts gets those from createGroundwaterPumpClaims in app/db/shared-machine-claims.ts and only changes targets. Node replay measured 32–35 ms first derivation and about 8 ms warm, versus under 0.01 ms for the same IDs.

## Outcome and scope

Use the existing claim definition to obtain IDs independently and apply the existing readiness gate before full derivation. Preserve preset and override behavior, zone changes, hidden assignments, storage failure recovery, prior result visibility, and server/client startup. Avoid a circular dependency with assignment loading.

## Acceptance and risks

Count derivations before readiness and show none run with pending settings. Check identical IDs and the first usable model on baseline and a saved forecast. Exercise missing snapshots, switching saves and restored assignments, run affected checks and the maintained headless browser smoke. Keep the UI identical. Pending means the current save-key and preset readiness check. Preserve behavior during same-save zone changes so a claim list update alone does not clear the worker or the visible result. Check saved pump choices and switching saves separately from navigation smoke.
