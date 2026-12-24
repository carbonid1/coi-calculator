# Plan 049 — Keep sync status changes from rerendering factory cards

## Summary

- Priority: P1
- Effort: M
- Risk: MED
- Depends on: none
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Checking for updates can stall navigation in a dense area even when no factory data changes.

## Current state

app/calculator.tsx calls useGameState at the top of Calculator. GameSyncStatus needs progress and timestamps, while ResourceProductsProvider uses products and current availability. A status update also re-enters groupProductionCardLines and the resource navigation provider. In a Node 24 production React DOM replay without layout, toggling just isSyncing in Default visited 139 card groups and took a median 79 ms over 15 samples.

## Outcome and scope

Keep the header current without reconstructing the settled calculator body on progress or timestamp-only updates. A memoized boundary with narrow inputs and a separate header consumer is one option. Preserve the same UI, focus, scroll, local navigation and selection, worker startup, saved settings, stale previews, retry, and availability styling. Real revision, snapshot, product or current-availability changes must reach their consumers.

## Acceptance and risks

Count Default card work across start and completion of an unchanged sync and show it disappears while the header updates. Verify a real data change, stale/unavailable transitions, startup and recovery still render. Run affected checks and the maintained headless browser smoke including keyboard sync, saved presets, navigation and stable focus. Avoid a custom comparison that can mask updates. Measure an unchanged 304 with a new timestamp and stable freshness separately from a real transition across the freshness boundary.
