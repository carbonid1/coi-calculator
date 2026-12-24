# Plan 022 — Check Steam installs even when a drive is missing

## Summary

- Priority: P1
- Effort: S
- Risk: LOW
- Depends on: none
- Category: dx
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

A common C-drive installation cannot be discovered on machines without an E drive. The missing drive also hides the setup hint on machines without the game.

## Current state

In `scripts/build-game-mod.ps1`, `scripts/build-mine-storage-control.ps1` and `scripts/build-train-network-monitor.ps1`, `$ErrorActionPreference = "Stop"` precedes an E then C search. The candidate probe calls `Join-Path $_` before `Test-Path`. With no E drive, PowerShell throws before checking C.

## Outcome and scope

Use a literal path to the existing Mafi.Core.dll marker during discovery so no provider needs to resolve a missing drive before Test-Path. Keep the explicit parameter and COI_ROOT precedence, E before C, the existing failure messages and all post-discovery build and install behavior.

## Acceptance and risks

Use PowerShell with temporary filesystem drives and a dummy DLL. Execute the scripts’ discovery portions through root selection, stopping before compilation. Check C alone, both drives, neither, explicit root and environment override for all three scripts. Parse each full script. Do not install or package mods. Windows compilation against game assemblies is separate from this probe.
