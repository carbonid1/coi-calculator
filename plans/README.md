# Improve plans

Run `ai:improve` to review drafts, deliver ready plans, reconcile open work or audit again.

## Plans

| Plan | Status | Implementation |
|---|---|---|
| [001 Add CI checks](001-add-ci-check-gate.md) | DONE, CI later retired | `5365995` |
| [002 Patch Next.js and bind to localhost](002-upgrade-next-bind-localhost.md) | DONE | `9ac42d8`, `5fa2986`, `5a229ab` |
| [003 Show the game sync failure](003-keep-sync-failure-reason.md) | DONE | `4246e91` |
| [004 Guard snapshot and pump storage writes](004-harden-browser-storage-writes.md) | DONE | `5a64265`, `0481eac` |
| [005 Stabilize test discovery and timeouts](005-stabilise-test-discovery-and-timeouts.md) | DONE | `2fab1bc` |
| [006 Fix the Keep ready toast separator](006-fix-keep-ready-toast-separator.md) | DONE | `d2a7c1a` |
| [007 Allocate module sources before global sources](007-allocate-module-sources-before-global-sources.md) | DONE | `622c6e3` |
| [008 Count shared retry shortfalls once](008-count-shared-retry-shortfall-once.md) | DONE | `bafce14` |
| [009 Name Bridge, calculator, and game version mismatches](009-name-the-snapshot-rejection-reason.md) | DONE | `77b5d40` |
| [010 Remove unused preference hooks](010-remove-dead-preference-hooks.md) | DONE | `203f6e1` |
| [011 Preserve pump assignments for missing areas](011-keep-hidden-pump-assignments.md) | DONE | `0f25459` |
| [012 Cover Next targets and appliance demand](012-cover-next-preset-production-targets.md) | DONE | `a59301d` |
| [013 Ignore worktrees and scratch output in ESLint](013-ignore-agent-worktrees-in-eslint.md) | DONE | `9a5d2dc` |
| [014 Trim browser smoke and manually sync the factory snapshot](014-trim-the-browser-smoke.md) | DONE | `89f952c` |
| [015 Normalize line endings](015-normalise-line-endings.md) | DONE | `4cc0cfc` |
| [016 Test map and layout parsers and data routes](016-test-map-layout-parsers-and-routes.md) | DONE | `e7ac74a` |
| [017 Keep the sync error beside cached data](017-keep-sync-error-beside-cached-factory.md) | DONE | `9a1b515` |
| [018 Remove unused exports](018-remove-unreferenced-exports.md) | DONE | `a8c73da` |
| [019 Report Bridge capture failures](019-bridge-reports-what-failed.md) | DONE | `78b3dc9` |
| [020 Guard Mine Storage Control settings startup](020-guard-mine-storage-settings-startup.md) | DONE | `91fd53c` |
| [021 Correct offshore stock forecasts for balanced deliveries](021-balanced-mine-bursts.md) | DONE | `a50929b` |
| [022 Check Steam installs even when a drive is missing](022-probe-steam-drives.md) | DONE | `1efd9b7` |
| [023 Label an unchanged Baseline as calculated](023-baseline-summary.md) | DONE | `75aa6cf` |
| [024 Keep navigation consistent when a synced area disappears](024-removed-area.md) | READY | — |
| [025 Pause only at the start of a train jam alert](025-new-jam-pause.md) | READY | — |
| [026 Remove unreachable source cards from Mines](026-mines-cleanup.md) | READY | — |
| [027 Count computing at each Office boost rate](027-mixed-office-computing.md) | READY | — |
| [028 Resolve building requirements across game languages](028-translated-buildings.md) | READY | — |
| [029 Reject unusable planning definitions before rendering](029-validate-planning-inputs.md) | READY | — |
| [030 Retain housing and computing in mixed and Default areas](030-mixed-area-inventory.md) | READY | — |
| [031 Keep Bridge and native fuel data in the same in-game month](031-snapshot-month.md) | READY | — |
| [032 Run game-independent mod checks without an installed game](032-portable-mod-tests.md) | READY | — |
| [033 Keep the previous Mine Storage rule active when saving fails](033-mine-rule-save.md) | READY | — |

## Dependency notes

- Plans 021–026 are independent. Deliver 023, 024 and 026 in order because they edit the same calculator component.
- Plans 027–032 have no hard dependencies. Serialize changes to the same recorded scenario, model or browser replay and recheck each against the delivery base.

## Needs your call

None.

## Findings considered and rejected

- The production dependency audit traced its high and critical entries to lint and build tools. No affected use in the calculator runtime or mod distribution surfaced.

## Planning decisions

- Run checks locally. GitHub CI was retired in `29c10d9`.
- Keep the existing UI. Configure settings in the game or through AI chat.
  Limit app changes to existing text, data attributes, logs, and stored data.
- Before proposing new work, check the previous findings, rejections, and
  execution notes with `git show 8587980:plans/README.md`.
