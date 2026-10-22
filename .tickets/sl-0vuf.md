---
id: sl-0vuf
status: closed
deps: []
links: []
created: 2026-10-22T14:08:21Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Effect compiler patch is skipped in CI: Dagger installs with --ignore-scripts, so typecheck runs without Effect diagnostics

The effect-tsgo patch only runs from the root 'prepare' lifecycle script. dagger/src/index.ts installs with 'bun install --ignore-scripts', so CI typechecks without Effect diagnostics. Fix: an explicit root package script (e.g. 'setup' = effect-tsgo patch && lefthook install) run after install both locally and in dagger/src/index.ts. Add a negative fixture with an Effect-specific violation that must fail the check, so a skipped patch cannot pass silently. Reported by sth-retro, which is doing the same setup; ask Shane before starting.

