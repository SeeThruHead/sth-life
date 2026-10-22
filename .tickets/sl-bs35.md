---
id: sl-bs35
status: closed
deps: []
links: []
created: 2026-10-22T14:08:21Z
type: task
priority: 2
assignee: Shane Keulen
---
# Wire type-aware oxlint with @effect/tsgo oxlint presets, reviewed against the house rules

@effect/tsgo ships oxlint presets in node_modules/@effect/tsgo/oxlint-presets (correctness, antipattern, effect-native, style, strict, recommended); none are wired up. Supported pairs per its README: oxlint 1.86-1.88 with oxlint-tsgolint 7.0.2003/7.0.2004 (we pin oxlint 1.88.0). Review each preset against packages/lint house rules instead of enabling everything, and avoid duplicate diagnostics between the tsc plugin and oxlint. Reported by sth-retro, which is doing the same setup; ask Shane before starting.

