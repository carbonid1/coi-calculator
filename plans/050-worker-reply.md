# Plan 050 — Return only the calculation when the worker settles

## Summary

- Priority: P2
- Effort: S
- Risk: MED
- Depends on: none
- Category: perf
- Planned at: 46c9aed on 2026-12-24

## Why this matters

Sending the already available factory model back to the browser adds main-thread work on every settlement including cache hits.

## Current state

app/helpers/factory-calculation/factory-calculation.worker.ts sends a full SavedFactoryCalculation on both settled paths. calculateInWorker in app/hooks/use-factory-calculation.ts retains the exact request. In 40 Node MessageChannel trials on the recorded factory, a settled transfer took 17.9 ms median with the model and 3.9 ms without. V8 serialization sizes were about 3.84 MB and 1.20 MB.

## Outcome and scope

Send the calculation with the settled response discriminator and revision. Reconstruct the full settled record from the matching request. Keep previews paired with their own saved models. Preserve IndexedDB format, cache behavior, error and revision handling, and outbound requests.

## Acceptance and risks

Prove a fresh solve, exact restore, changed inventory with reusable input, preview and superseded job still pair with the correct model. Compare message size or transfer cost on the fixture. Run affected worker, scheduling and hook checks plus headless browser smoke. Do not attach an earlier result to the newest queued model. Verify the client message handler while A is active and B queued. Pair A with its original model and preserve any preview’s independent revision.
