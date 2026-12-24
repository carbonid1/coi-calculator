# Plan 037 — Reject snapshots missing required building definitions

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: 034 for the shared game-state validation tests
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A damaged definition list can crash the calculator during sync or cache restore.

## Current state

app/game-state.ts cross-checks Office but accepts the recording with SolarPanel, DataCenter or FastBreederReactor removed from buildingDefinitions. app/helpers/build-module-lines/build-module-lines.ts needs these definitions during maintenance projection and deriveCalculatorModel throws before the worker starts. BuildingDefinitionSnapshot.cs exports entity prototypes and rack data.

## Outcome and scope

Reject missing definitions at the shared snapshot boundary for real area and production prototypes needed by model derivation, including installed BasicServerRack inventory. Respect intentional synthetic or ignored entities such as non-production infrastructure in app/db/modules/area-static-infrastructure.ts. SolarPanel appears only in production here. Avoid hard-coding the recorded factory or changing game data. Preserve sync rejection and recovery behavior.

## Acceptance and risks

Mutate the recording one definition at a time and show normalization fails safely, covering production-only and area rows and a populated data center. Prove an intact snapshot still derives. Check fixture assumptions against Bridge export before adapting any synthetic test. Run affected tests and browser sync smoke.
