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
| [024 Keep navigation consistent when a synced area disappears](024-removed-area.md) | DONE | `46d0626` |
| [025 Pause only at the start of a train jam alert](025-new-jam-pause.md) | DONE | `a42b1b3` |
| [026 Remove unreachable source cards from Mines](026-mines-cleanup.md) | DONE | `6eee177` |
| [027 Count computing at each Office boost rate](027-mixed-office-computing.md) | DONE | `323b086` |
| [028 Resolve building requirements across game languages](028-translated-buildings.md) | DONE | `e458ddf` |
| [029 Reject unusable planning definitions before rendering](029-validate-planning-inputs.md) | DONE | `94c00ac` |
| [030 Retain housing and computing in mixed and Default areas](030-mixed-area-inventory.md) | DONE | `531cd29` |
| [031 Keep Bridge and native fuel data in the same in-game month](031-snapshot-month.md) | DONE | `d600e70` |
| [032 Run game-independent mod checks without an installed game](032-portable-mod-tests.md) | DONE | `77b4f7c` |
| [033 Keep the previous Mine Storage rule active when saving fails](033-mine-rule-save.md) | DONE | `53406f7` |
| [034 Accept Bridge configurations for ordinary station modules and reactors](034-bridge-configs.md) | DONE | `2536a03` |
| [035 Use local pump capacity before importing the balance](035-local-pumps.md) | DONE | `9ec8028` |
| [036 Reserve feasible cargo pickups from shared offshore stock](036-shared-pickups.md) | DONE | `82decf4` |
| [037 Reject snapshots missing required building definitions](037-building-coverage.md) | DONE | `d594929` |
| [038 Keep input-balanced processing within its local supply](038-local-casters.md) | DONE | `c1649a0` |
| [044 Reject unsupported products in required recipe bindings](044-recipe-products.md) | DONE | `9fac03e` |
| [045 Count fixed pooled transfer shortages once](045-transfer-shortfall.md) | DONE | `6e72965` |
| [046 Route shared cargo through ships that can sail](046-fuel-eligible-ships.md) | DONE | `c4dab0f` |
| [039 Show the focused Unity cost in Contracts](039-contract-unity.md) | DONE | `a4f3770` |
| [040 Use each lab tier for station demand and Unity](040-lab-costs.md) | DONE | `2b7c553` |
| [041 Recover the Supply trail when an area disappears](041-supply-scope.md) | DONE | `6912110` |
| [042 Show blocked shipping in the world mine summary](042-shipping-status.md) | DONE | `3011733` |
| [043 Require an explicit sensor choice after a storage changes product](043-sensor-product.md) | DONE | `e580958` |
| [047 Check only relevant flows during solver retries](047-deficit-probes.md) | DONE | `77bda22` |
| [048 Reuse the fresh server import for the first polling interval](048-first-poll.md) | DONE | `6702800` |
| [049 Keep sync status changes from rerendering factory cards](049-sync-render.md) | DONE | `3469f97` |
| [050 Return only the calculation when the worker settles](050-worker-reply.md) | DONE | `35e6cd3` |
| [051 Reuse invariant demand calculations across propagation passes](051-demand-loop.md) | DONE | `6c70a87` |
| [052 Derive the calculator model once saved settings are ready](052-ready-model.md) | DONE | `60996f8` |
| [053 Skip decoding the unused browser fallback on live startup](053-snapshot-fallback.md) | DONE | `da73054` |
| [054 Avoid serializing the same irrigation inputs throughout a solve](054-irrigation-lookups.md) | DONE | `a0e6dae` |

## Dependency notes

- Plans 021–026 are independent. Deliver 023, 024 and 026 in order because they edit the same calculator component.
- Plan 030 uses the recorded area entities exposed in 029 for its digester regression. Plans 027, 028 and 031–033 have no dependencies.
- Keep 034 → 037 → 044, 035 → 045 and 036 → 046 in order within their shared validation or allocation paths. Run 038 separately from edits to the core solver.
- Deliver 039 → 040 → 041 → 042 in order for calculator and browser coverage. Plan 042 also uses 046. Plan 043 is independent.
- Sequence 047 → 051 in the solver, 048 → 053 in the sync hook and 049 → 052 in the calculator. Keep any shared browser smoke edits sequential. Plans 050 and 054 are independent.

## Performance results for 047–054

- The headless replay took one Bridge capture through the first calculation, down from two. A failed import still retried immediately.
- In a production React replay of Default, an unchanged sync went from 139 card groups visited per status update to zero. The header still updated. This excludes layout and paint.
- The recorded worker reply fell from 3,804,900 to 1,198,304 bytes using Node V8 serialization.
- Against `46c9aed`, median solver time fell from 3.37 to 2.25 seconds on Baseline and from 31.27 to 20.05 seconds on Appliances & Iron Ore. All results matched, including map and set order.

Solver measurements used Node 24 and the unfiltered `tests/fixtures/factory.json.gz`. Bundle both versions with Rolldown, alternate their order across four trials each, normalize the snapshot, derive the preset with empty pump assignments and copy the input with `structuredClone`. Time only `calculateFactoryCalculation`. These measurements exclude import, rendering and the live game.

## Needs your call

None.

## Findings considered and rejected

- The production dependency audit traced its high and critical entries to lint and build tools. No affected use in the calculator runtime or mod distribution surfaced.
- A synthetic Water link plus a factory-wide groundwater reserve can overproduce. The app only configures produce-to-demand links for Sea Water, so defer this allocation change until Water links are available.
- The fallback area solve took under 0.3 ms on the recorded presets. Caching it adds more invalidation risk than benefit.
- The island outline and warm aquifer inventory each took under 1 ms on the replay. Leave their rendering alone.
- Re-encoding the initial snapshot as a JSON string saved about 5 ms of encoding and no bytes while adding a client parse.
- Serializing the worker input key took 2–3 ms off the main thread. Retain exact cache matching.

## Planning decisions

- Run checks locally. GitHub CI was retired in `29c10d9`.
- Keep the existing UI. Configure settings in the game or through AI chat.
  Limit app changes to existing text, data attributes, logs, and stored data.
- Before proposing new work, check the previous findings, rejections, and
  execution notes with `git show 8587980:plans/README.md`.
