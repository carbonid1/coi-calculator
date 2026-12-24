# Plan 044 — Reject unsupported products in required recipe bindings

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: 037 first for shared validation coverage
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A snapshot can pass validation and crash model derivation with Unsupported recipe product.

## Current state

app/factory-definitions.ts validates nonempty product IDs and binding presence. In the recording replacing an input or output ID on the bound FastBreederReactor recipe (binding fbr-0x) with an unknown ID passes normalization, then app/helpers/planning-recipes/factory-recipes.ts throws in withFactoryDefinition.

## Outcome and scope

Validate required factoryRecipeBindings at the shared snapshot boundary using the same resolution and ignored-product rules as conversion. Preserve aliases, PollutedAir and PollutedWater exceptions, and Virtual_MechPower only where conversion ignores it on generated electricity output. Unrelated catalog recipes need not be supported. Avoid import cycles and schema changes.

## Acceptance and risks

Demonstrate safe rejection for each mutated side of the binding and successful normalization and derivation for the intact recording. Cover ignored and unrelated cases. Run affected checks and browser sync smoke. Avoid widening rejection to unused mod recipes.
