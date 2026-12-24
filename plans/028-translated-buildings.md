# Plan 028 — Resolve building requirements across game languages

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Changing the game’s display language can prevent a valid factory from opening. Changing just the SolarPanel definition’s name in the recording makes derivation fail on the English label.

## Current state

In `game-mod/CoiCalculatorExporter/BuildingDefinitionSnapshot.cs`, the exporter provides a stable prototype ID and calls `getProtoName`, which returns TranslatedString in `ForestrySnapshotCollector.cs`. The labels in `app/db/solar.ts` are English. `getBuildingData` in `app/db/buildings.ts` uses the label if neither an ID nor alias is present. `app/helpers/build-module-lines/build-module-lines.ts` throws on a missing match while projecting maintenance during model derivation.

## Outcome and scope

Resolve calculator-owned templates by stable prototype identity, including solar panels and other name-only bindings exposed by both selectable preset replays. Prefer available prototype information or extend the established aliases with verified mappings. Preserve translated display labels, existing synthetic ledgers, valid zero costs and rejection of genuinely unknown explicit IDs. Do not change game rates or mechanics.

## Acceptance and risks

Change only building definition display names on an in-memory copy of the recorded factory. Normalize, derive Baseline and next and compare stable per-line prototype IDs, workers and power with the unmodified results. Confirm existing unknown-ID guards in `app/helpers/building-stats/live-building-requirements.test.ts`. Use verified game or API evidence for any game data edits. Run affected Vitest, recorded factory, typecheck and lint. A new alias for an ambiguous label must be verified before use. Use repeated opaque names to rule out accidental label matches and compare `line.recipe.buildingData?.prototypeId` for the resolved identity.
