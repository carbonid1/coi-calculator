# Plan 025 — Pause only at the start of a train jam alert

## Summary

- Priority: P2
- Effort: S
- Risk: LOW
- Depends on: none
- Category: bug
- Planned at: 7eacf15 on 2026-12-24

## Why this matters

Enabling pause during a jam can immediately pause the simulation for an alert the player has already seen. The mod describes this option as applying when a new jam alert starts.

## Current state

In `game-mod/TrainNetworkMonitor/TrainJamMonitor.cs`, Update leaves `m_pauseHandledForCurrentAlert` false if the setting is off at the start of a red alert. Later updates test the setting again. `syncTrainNotifications` already tracks the transition with `m_isRedAlertActive`. See the pause control in `TrainNetworkSettingsPanel.cs` and the mod README.

## Outcome and scope

Gate the pause command on entry into a red alert, capturing the transition before notification sync. Reuse the existing alert state. Preserve thresholds, timing, notifications, already-paused and missing-scheduler guards, and recovery. Limit changes to this monitor. No mod packaging, releases or installs.

## Acceptance and risks

Exercise the actual monitor’s Update method before and after the change with a temporary C# harness and minimal game boundary stand-ins if game assemblies are unavailable. Start disabled, enable during a sustained alert, recover, and trigger another alert. Only the new enabled alert should schedule a pause, exactly once. Check an already-paused simulation too. Disclose limits of stand-ins. Unpausing during that same alert must not schedule a delayed pause. Keep notifications updated on every tick.
