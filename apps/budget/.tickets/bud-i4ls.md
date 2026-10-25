---
id: bud-i4ls
status: in_progress
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: epic
priority: 2
assignee: Shane Keulen
---
# Budget app on the habits architecture: LiveStore, Effect, React


## Notes

**2026-10-25T16:31:44Z**

2026-10-25 build order after Shane approved the event design (bud-4cea). Budget lands on life-architect's framework steps, not before them:
1. Now, no framework dependency: bud-p2xq, the kernel (money, months, days) and the budget math as pure modules with property tests: Ready to Assign, available carry-over, the monthly rollups and the forward recalculation after a past-month edit. Then the event schemas and pure appliers for configuration and transactions (bud-5n1v, bud-vdpt), as concept modules with no LiveStore wiring.
2. After framework step 2 (sl-0gvt, identity, sessions, API tokens and preferences in the framework): budget drops its copied identity domain and uses the framework's.
3. After framework step 3 (sl-bzcy, server assembly from module calls: actions, MCP tools, jobs, LiveStore schema, migrations): wire the events, tables and materializers into LiveStore; actions, public commands with caller ids, published events; the server (bud-gl6s); scheduled entries as a server job.
4. After framework step 4 (sl-g1fu, client machinery): pages connected to LiveStore (bud-uxhn), then bud-0wfp and bud-kk4v, then deploy (bud-jw8c).
Reports, dashboard and FIRE follow once real data exists. Not now: selective YNAB import (bud-pv22). bud-tod1 is covered by packages/framework (EventLog, SyncBackend, ServerStores); with no sharing, membership is just the owner.

**2026-10-25T20:35:07Z**

Server slice 1 (feature-life 01M5TC7Y9CQ1ZX1GBHHCTXQJV1): Configuration and Transactions services with repos on the per-user server store; actions GetBudget, CreateBudget, OpenAccount, AddGroup, AddCategory, RenameCategory (configuration) and AssignMoney, MoveMoney (money), on RPC and MCP, with handler tests and traces. Later slices: the rest of the configuration actions, transactions and payees, published events, the scheduled-entry job.

**2026-10-25T21:49:59Z**

Follow-up: when sl-wta9 lands (kernel Day checks real dates), drop TransactionDate/realDay from domains/transactions/Transaction.ts and use Day in RecordTransaction. sl-ri9n tracks the long handler test hang (transactions handler test split in two meanwhile).
