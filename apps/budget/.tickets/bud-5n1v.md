---
id: bud-5n1v
status: in_progress
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Configuration domain: budgets, accounts, category groups, categories, targets, payees, scheduled transactions


## Notes

**2026-10-25T16:31:44Z**

2026-10-25: pure part (event schemas, appliers, rollup math) can start now; LiveStore wiring waits for framework step 3 (sl-bzcy). Design approved in bud-4cea.

**2026-10-25T17:07:41Z**

2026-10-25: domains/configuration/Events.ts with the approved events (BudgetCreated/Renamed, AccountOpened/Renamed/Noted/Closed/Reopened/Moved, GroupAdded/Renamed/Moved/Hidden/Shown/Deleted, CategoryAdded/Renamed/Noted/Hidden/Shown/Moved, TargetSet/Removed, CategoryDeleted with a replacement) and tables configuration_budget/accounts/groups/categories. Order is a fractional position chosen by the client. A repeated create is ignored (first wins). GroupDeleted is refused while the group still has categories, checked where the event is applied. CategoryDeleted keeps the row (deleted=1) for history; moving its money and transactions is the transactions domain's CategoryMerged, committed in the same action. Decided: payees live in the transactions domain (only transactions use them). AccountClosed's zero-balance rule is checked by the action only, since the balance belongs to the transactions domain.
