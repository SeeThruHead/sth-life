---
id: sl-bt9o
status: closed
deps: []
links: []
created: 2026-10-25T17:30:12Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Tests fail at vitest's 5 s default whenever the Mac or the CI container is busy (ynab, lint, kernel, wish-farm all seen on 2026-10-25), though each passes in well under a second alone

Same cause as sl-jc1l, in every suite: the default per-test limit is 5 s, and contention from parallel seats, Dagger and encodes stretches healthy tests past it. Every vitest config except budget-legacy's now sets testTimeout to 20 s; a real hang still fails, after 20 s.

