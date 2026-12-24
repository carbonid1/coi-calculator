# Plan 053 — Skip decoding the unused browser fallback on live startup

## Summary

- Priority: P2
- Effort: S
- Risk: MED
- Depends on: 048
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Parsing a whole second factory on the main thread delays startup even though the server supplied a usable snapshot.

## Current state

app/hooks/use-game-state.ts unconditionally calls readCachedSnapshot and schedules withCachedSnapshot. With live data, the latter returns current unchanged. Parsing and normalizing the 2.25 MB recorded snapshot took about 9 ms median in Node, excluding storage. The initial write also checks shouldPersistInitialSnapshot against this result.

## Outcome and scope

On live startup avoid decoding and validating an unused fallback. Preserve timely persistence and avoid rewriting an identical current fallback, for example by comparing serialized data in the scheduled write. Without live data keep full validation and existing error retention. Maintain latest-write ordering, unmount cleanup, and removal of stale storage when writing fails. Keep the storage key and format.

## Acceptance and risks

Demonstrate zero fallback normalization on a live load. Verify that valid offline data works, malformed data is rejected, a newer sync wins and a storage failure leaves no older fallback where removal works. Preserve same-factory write suppression for identical content. Run affected storage and sync tests and headless browser smoke. Include the race where sync succeeds before the initial timer and a storage comparison read throws but a write can still succeed.
