---
id: sl-ujfr
status: closed
deps: []
links: []
created: 2026-10-24T13:18:29Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Component tests fail on the first run after dependencies change (Vitest reports 1 unhandled error, no tests), pass on rerun

Seen three times on 2026-10-24 in habits and wish-farm test:components after workspace package changes. Likely Vite re-optimising dependencies mid-run. Find the error and fix (optimizeDeps include list or warm-up).


## Notes

**2026-10-24T14:55:15Z**

Cause: Vite discovered effect/ai (wish-farm) and effect/rpc (habits) only after the first test file loaded, re-optimised and reloaded, so test files failed to import (Failed to fetch dynamically imported module). Fixed by listing both in optimizeDeps.include in each app's vitest.components.config.ts; both suites now pass from a cleared cache.
