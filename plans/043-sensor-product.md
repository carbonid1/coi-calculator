# Plan 043 — Require an explicit sensor choice after a storage changes product

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Editing a threshold can silently retarget a suspended Mine Storage rule to the wrong product.

## Current state

game-mod/MineStorageControl/MineStorageMonitor.cs and MineStorageRule.cs match both storage and product. MineStorageUi.cs selects an edited sensor and restores refreshed dropdowns by entity ID alone. A storage changed from iron to copper can look unchanged under its custom name and save as copper.

## Outcome and scope

Match the stored or previously selected sensor by entity and product on both edit and refresh. Clear a mismatch to the existing placeholder until explicitly selected. Retain towers, grouped legacy rules, normal edit/refresh, and the previous active rule if a save fails as in plan 033. No persistence or monitor policy change.

## Acceptance and risks

Exercise unchanged and changed product paths through panel edit and refresh with a same-ID storage. Confirm Save cannot silently replace the rule and explicit reselection works. Recheck failed saves, run scripts/test-mods.ps1 and affected checks. Use a temporary panel harness with game stubs if the Windows game is unavailable, recording the live verification limit.
