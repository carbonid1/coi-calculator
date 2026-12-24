# Plan 024 — Keep navigation consistent when a synced area disappears

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

After a sync removes the selected area, the calculator shows an unrelated module with no heading or selected tab. Resource supply can also lose its way back.

## Current state

In `app/calculator.tsx`, a missing module falls back to `configuredModules[0]` while `ModuleSwitcher` and the resource supply origin still receive the absent ID. In `app/components/ModuleSwitcher.tsx` both title and Back label depend on an exact match. `app/helpers/live-area-modules/live-area-modules.ts` derives modules from the named zones of each snapshot.

## Outcome and scope

Use Factory Total, the initial section, as the fallback for a missing area on a settled result. Keep the content, heading, selected tab and navigation origin in agreement. If the origin disappears while on Resource supply, Back should lead to Factory Total. Preserve valid area and special section selections, diagnostic focus, and stale-result behavior. No new UI or saved preferences.

## Acceptance and risks

Exercise the change in the existing headless browser smoke using a temporary named zone in the replay followed by a sync without it. Verify heading, selected navigation and displayed content, plus Back when the origin disappears. Restore the normal replay for later steps. Check `pnpm test:affected`, typecheck, lint and `node --test tests/browser.smoke.mjs`. Avoid resetting navigation while the replacement calculation is pending. A temporary entry such as `{ id: 1900001, name: "Temp Area" }` in `logisticsZones` needs no buildings. Once an area is gone, keep the fallback even if the ID returns until the player selects it again.
