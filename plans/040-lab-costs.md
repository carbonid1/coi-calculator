# Plan 040 — Use each lab tier for station demand and Unity

## Summary

- Priority: P2
- Effort: M
- Risk: MED
- Depends on: 039 first for shared calculator and browser coverage
- Category: bug
- Planned at: a75372a on 2026-12-24

## Why this matters

Lower-tier labs can spur an unnecessary station upgrade and overstate Unity spending.

## Current state

app/helpers/space-research-attention/space-research-attention.ts multiplies running labs by 48 despite runningSpaceResearchPoints in derive-calculator-model.ts. app/calculator.tsx charges all active ResearchLab lines as Research Lab IV. Recorded ResearchLab4 needs 24 points and 0.400391 Unity. ResearchLab5 needs 48 and 0.5.

## Outcome and scope

Use actual snapshot point demand for running-lab attention and active line prototype costs for budget totals and labels. Deduplicate shared capacity once and keep planned versus running semantics, module fallback navigation, paused labs, station mismatches and existing mode guards. Keep the existing UI.

## Acceptance and risks

The replay has three ResearchLab5 entities, so use representative tier changes in memory. Show two running ResearchLab4 labs fit level 3 with 48 points and cost 0.800782 together. Check a mixed pair needs 72, costs 0.900391 and can prompt a real upgrade. Verify high-tier behavior, avoid repeated charges across pooled lines, and exercise recorded factory, attention and headless browser coverage.
