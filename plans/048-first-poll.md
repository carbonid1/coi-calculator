# Plan 048 — Reuse the fresh server import for the first polling interval

## Summary

- Priority: P1
- Effort: S
- Risk: MED
- Depends on: none
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Opening the calculator repeats a full capture on the game simulation thread even when the page just imported the same factory.

## Current state

app/page.tsx reads the snapshot. app/hooks/use-game-state.ts starts startGameStatePolling in app/helpers/game-state-polling/game-state-polling.ts at nextPollAt zero. app/api/game-state/route.ts reads before checking the ETag. Each read in app/server/read-game-state-snapshot.ts makes six upstream calls, including the simulation handler in CoiCalculatorExporterMod.cs. A fresh page followed by 304 in a Node replay took 12 calls and 4,507,124 upstream body bytes.

## Outcome and scope

Credit a successful fresh live server snapshot toward the first one-minute interval. Check freshness again at hydration. Use the remaining time from capture for a valid timestamp. Poll immediately for missing, failed, cached, stale, invalid or future timestamps. Keep the existing one-minute cadence after completion, visibility handling, timeout, serialization, validators and keyboard or button force sync.

## Acceptance and risks

Prove one capture on a fresh visible startup using the replay counter or equivalent, with a bounded observation before the next due poll. Exercise fake timers, delayed hydration, hidden/resumed, failed startup and forced sync. Run affected tests and node --test tests/browser.smoke.mjs including 304. Never delay recovery or permit overlapping requests. Require server freshness and a capture age of at least zero and under 20,000 ms at hydration. The first ready() in the browser replay provides a point to check snapshotRequests relative to the first page load.
