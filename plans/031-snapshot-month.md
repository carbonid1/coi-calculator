# Plan 031 — Keep Bridge and native fuel data in the same in-game month

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

The reader checks native dates on both sides of collection but can combine a Bridge capture from a different month with native history. The cargo adjustment in planning baselines assumes a common window. The browser replay currently combines July and December in year 24575.

## Current state

In `app/server/read-game-state-snapshot.ts`, the final 503 guard compares game IDs, session IDs and two native game-info dates to history. `game-mod/CoiCalculatorExporter/WeatherSnapshot.cs` exports the current calendar date as `weather.startDate` at capture. `app/db/weather.ts` validates it. The fixture has year 24575, month 7, day 24, while `tests/browser.smoke.mjs` hardcodes 24575-12-23. `app/db/planning-baselines.ts` subtracts Bridge cargo fuel from the native total.

## Outcome and scope

Check the Bridge capture month against the already validated native month using the month index in `app/server/native-hydrogen-history.ts`. Use the existing transient 503 path on mismatch. Accept different days within the same month. Keep IDs, history totals, deadlines, Bridge schema and game data unchanged. Derive the browser replay’s native dates and the start of its completed 120-month window from the recording.

## Acceptance and risks

Extend the mock in `app/server/read-game-state-snapshot.test.ts` with a capture date. Demonstrate rejection of a mismatched Bridge month while native reads and IDs agree, plus recovery on a matching month with a different day. Preserve native rollover tests and numerical browser assertions. Run `pnpm test:affected`, typecheck, lint and `node --test tests/browser.smoke.mjs`. Verify only against the replay unless matching live data is available. Distinguish the changed-game error from a generic connection failure, since both return 503.
