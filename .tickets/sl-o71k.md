---
id: sl-o71k
status: closed
deps: []
links: []
created: 2026-12-13T02:13:35Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [bug-report]
---
# Build id stamped into every app's bundle

CI passes the commit into each app's Vite build as a define (import.meta.env.STH_LIFE_COMMIT, from the suite image's STH_LIFE_COMMIT build arg); the framework reads the build id at run time as the commit plus the hashed entry file name the page loaded. The crash span and the live browser traces carry it, so every app reads it the same way. Step 1 of the bug report brief (answer 3).

## Acceptance Criteria

BuildId module in packages/framework with tests; the three suite apps stamp it; the Dockerfile and publish pass the commit; crash span and Telemetry resource carry it.

