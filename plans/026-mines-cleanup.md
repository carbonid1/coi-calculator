# Plan 026 — Remove unreachable source cards from Mines

## Summary

- Priority: P3
- Effort: S
- Risk: LOW
- Depends on: none
- Category: tech-debt
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

The Mines view still maintains a second set of source cards that no player can reach. They duplicate parts of other views and obscure the active disposal path.

## Current state

The only `MinesView` caller in `app/calculator.tsx` passes `sourceResults={[]}`. In `app/components/MinesView.tsx`, every source section returns null for that input. WorldMinesView and WaterPlanningView are rendered separately.

## Outcome and scope

Remove the unused prop, section definitions, source-only rendering and their unused imports. Preserve the rendered disposal cards, quantity formatting, focus targets, filtering, surrounding layout, and sibling views. Keep the component name and other source consumers intact.

## Acceptance and risks

Check references before deletion. Run typecheck, lint, `pnpm test:affected` and `node --test tests/browser.smoke.mjs` for the Mines navigation and content. No new test for deleted unreachable markup. The replay does not assert the disposal cards directly. Compare the sink markup and focus keys with the base as well.
