---
id: sl-ri9n
status: open
deps: []
links: []
created: 2026-10-25T21:49:43Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A long server handler test with a run of refused actions hangs (Handler, afterSuccess or LiveStore scheduling)

life-dev, bud-i4ls slice 2: a budget handler it.effect running ~20 actions with a run of refusals (BeforeBudget, AccountNotFound, PayeeNotFound, SplitUnbalanced, a refused DeleteTransactions, TrackedNotBudgeted) waits forever at ~8% CPU. It passes when split in two or when the last steps are wrapped in Effect.timeout. Repro: ~/tmp/investigations/bud-i4ls-hang/ (notes.md, handlers.test.ts against a97b154). Suspect framework Handler/afterSuccess or server LiveStore scheduling.

