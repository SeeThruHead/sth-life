---
id: sl-ujfr
status: open
deps: []
links: []
created: 2026-10-24T13:18:29Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Component tests fail on the first run after dependencies change (Vitest reports 1 unhandled error, no tests), pass on rerun

Seen three times on 2026-10-24 in habits and wish-farm test:components after workspace package changes. Likely Vite re-optimising dependencies mid-run. Find the error and fix (optimizeDeps include list or warm-up).

