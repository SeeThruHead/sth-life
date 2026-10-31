---
id: sl-77am
status: closed
deps: []
links: []
created: 2026-10-31T13:51:02Z
type: chore
priority: 1
assignee: Shane Keulen
---
# Pre-commit hook checks formatting

A commit of an unformatted e2e step (bud-hvo0) passed the hooks and failed the suite's format check in CI (run 1136). The pre-commit hook ran typecheck and lint only; it now runs the format check of affected projects too.

