# Plan 034 — Accept Bridge configurations for ordinary station modules and reactors

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A valid station or power plant can prevent the entire factory from syncing.

## Current state

ProductionSnapshotCollector.cs and AreaEntitySnapshotCollector.cs under game-mod/CoiCalculatorExporter emit station settings for ITrainStationModule. Production also emits settings for NuclearReactor. app/game-state.ts restricts these to four electrified freight types and FastBreederReactor. Replacing TrainStationLoose_ELEC with TrainStationLoose or TrainStationShielded_ELEC in the corresponding recorded rows makes normalization fail. A reactor row switched to NuclearReactor or NuclearReactorT2 with its settings also fails.

## Outcome and scope

Accept the Bridge-supported families in both relevant entity lists. Cover Loose, Unit, Fluid, Molten and Shielded freight with and without _ELEC. Do not infer fuel, empty or root modules from names alone. Ordinary reactors are NuclearReactor and NuclearReactorT2 in production. Keep fields present and nullable as appropriate, required FastBreeder settings, shape checks and rejection on unrelated buildings. The recording supplies prototype IDs but ordinary configurations need representative test rows. Keep breeder calculations specific to FastBreederReactor. Leave game data and schema unchanged.

## Acceptance and risks

Prove valid ordinary freight, shielded and reactor variants normalize and derive through the recorded snapshot path. Check malformed and unrelated configurations still fail. Exercise affected validation tests and the existing headless browser sync smoke. Beware treating every similarly named building as a configured station.
