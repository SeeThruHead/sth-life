---
id: sl-pgfz
status: in_progress
deps: []
links: []
created: 2026-10-30T10:26:38Z
type: task
priority: 2
assignee: Shane Keulen
---
# App checks run as moon tasks: typecheck, lint, format and each test suite cached and run in parallel

An app's check ran bun run check, one process for typecheck, lint, format and every vitest suite, so CI never reused a cached suite and reported one task. Make each app's check a moon task that depends on its typecheck, lint, format and per-suite test tasks, like the packages already do.

