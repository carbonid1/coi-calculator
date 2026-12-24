# Plan 029 — Reject unusable planning definitions before rendering

## Summary

- Priority: P1
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

A malformed Bridge reply can be accepted as a compatible factory, then throw during model derivation. Unrecognized coolant, statue fuel or Office supplies and missing Office building requirements each expose this failure.

## Current state

In `app/planning-state.ts` and `app/office-focus-state.ts`, nonempty strings pass ID checks. `app/helpers/planning-recipes/planning-recipes.ts` and `app/helpers/office-recipes/office-recipes.ts` require resolvable resources. In `app/game-state.ts`, the building and Office catalogs are validated independently, but `calculateOfficePlan` in `app/db/offices.ts` needs the matching building for each used Office. Model derivation happens before the worker in `app/calculator.tsx`.

## Outcome and scope

Validate both rack coolants, chiller inputs and outputs, statue fuel and Office supplies with the same resource resolver their consumers use. Check every Office definition’s prototype ID against building definitions at the snapshot boundary, including paused and planned tiers. Use the IDs in `app/db/office-catalog.ts` for Office I and II in `app/test-fixtures/building-requirements.ts` if the fixture still falls back to labels. Keep the existing invalid-snapshot path and do not reject unrelated catalog products or invent fallback rates. Preserve supported aliases.

## Acceptance and risks

Mutate one reference at a time in `app/game-state.test.ts` or an existing recorded validation scenario and verify normalization returns null before the model can throw. Include missing OfficeBuildingT3 with that tier in use and validate a normal snapshot afterward. Run affected Vitest, recorded factory, typecheck, lint and the browser replay for API-to-worker recovery.
