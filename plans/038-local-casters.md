# Plan 038 — Keep input-balanced processing within its local supply

## Summary

- Priority: P1
- Effort: S
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

A blocked chain can still produce steel with material from an unrelated area.

## Current state

app/helpers/processing-links/calculate-processing-chains.ts configured() strips the linked resource from moduleInputIds even for an input-balanced caster. In processing-links.test.ts use lines(), set the caster to balanceBy input and moduleInputIds and balanceInputIds to moltenSteel. Add a fixed remote producer of 10 moltenSteel, provide water 2 and demand titaniumSlag 10 without oxygen. The furnace stops but the caster runs at 100% with processingQuantity 0.

## Outcome and scope

Retain module boundaries for ordinary input-balanced draws on linked casters. A blocked route must not unlock remote material. Keep valid local input, explicit transfers, processing floors and ordinary output-balanced competition working. Preserve the existing replacement of broad surplus rules so the ledger counts each reservation once.

## Acceptance and risks

Pin the small counterexample before allocation edits. Verify blocked and partially supplied cases against a healthy local case, including the material ledger. Run processing-links tests and the recorded processing-chains and relevant factory smoke scenarios, checking existing allocation priorities.
