# Plan 032 — Run game-independent mod checks without an installed game

## Summary

- Priority: P3
- Effort: S
- Risk: LOW
- Depends on: none
- Category: dx
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Developers without the Windows game installation cannot invoke two existing C# regressions through the build scripts. Both suites compile independently under PowerShell 7.

## Current state

In `scripts/build-game-mod.ps1`, geometry runs after game assembly resolution. `scripts/build-mine-storage-control.ps1` runs its rule tests only after compiling the game mod. The self-contained pairs are `FactoryFootprint.cs` with `tests/bridge-geometry.smoke.cs` and `MineStorageRule.cs` with `game-mod/MineStorageControl/tests/MineStorageRuleTests.cs`. The separate cargo smoke imports Mafi types.

## Outcome and scope

Provide one documented PowerShell 7 command for geometry and rule checks. Use the existing C# sources and their Main methods via Add-Type or an equally small in-memory compiler path. Avoid installing packages, duplicating tests, changing normal mod builds or requiring this runtime for web work. Keep cargo and game-bound code under the existing Windows build. Compile each source pair together. The test classes are internal and their Main methods are public and static.

## Acceptance and risks

Run the new command without COI_ROOT, including from outside the repo. Expect 128 footprint replays, empty geometry and 41 mine storage checks. Ensure missing inputs, compiler errors and assertion exceptions fail the command with a nonzero exit. Use disposable copies for failure checks. No generated executables or changes to user settings.
