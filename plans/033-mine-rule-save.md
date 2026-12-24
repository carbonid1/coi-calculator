# Plan 033 — Keep the previous Mine Storage rule active when saving fails

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: bug
- Planned at: 75aa6cf on 2026-12-24

## Why this matters

A failed settings write closes the editor as if the change succeeded. The tower can immediately begin following a different rule from the one the player saved.

## Current state

In `game-mod/MineStorageControl/MineStorageMonitor.cs`, `QueueSaveRule` removes the old rule, adds the new copy, then calls `Save()` and `completed(true)`. `Save()` only logs a false result from `ModJsonConfig.TrySetValue`. `QueueRemove` and `QueueEnabled` also change the live list first. In `MineStorageUi.cs`, a positive result closes the editor and the rule list rebuild depends on its encoded contents.

## Outcome and scope

The owner chose to keep the old rule active on failure. Validate and save proposed adds, edits, removals and toggles before applying them to the active rules. Preserve the old thresholds, enabled state and pause ownership on a rejected write. Use the existing error display, keep failed editor inputs available for retry and make the toggle reflect the actual state. Keep the current file format and load-failure guard. Manual overrides and automatic tower actions must remain immediately effective even if their subsequent save fails.

## Acceptance and risks

Exercise a rejected write and a successful retry against the monitor, including a change that would otherwise pause the tower. Verify no phantom new rule, removal or toggle, correct editor completion, and continued manual override while writes fail. Cover failure by false result or exception. Check repeated rejected toggles even if the rules and error text stay identical. Clear the visible error after a successful retry or dismissal. An unrelated background save must not dismiss a failed edit. Check that subsequent normal saves only see accepted changes. Run the existing Mine Storage rule suite. Use temporary config and entity stand-ins if the game is unavailable and disclose that limit. No release or installation.
