---
id: sl-jpdx
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# The Budget contract package (packages/budget-contract): YNAB-model reads and keyed writes, per person


## Notes

**2026-10-28T22:39:04Z**

packages/budget-contract/Budget.ts: BudgetApi (Effect RPC group). Speaks YNAB's model (schemas re-exported from @sth-life/ynab). Every call carries person (framework Internal.Person); every write carries commandId. Calls: Connect, Disconnect, Connection, Categories, Accounts, CurrentMonth, MonthOf, Scheduled, Transactions, SetTarget, MoveCategory, Unschedule, EnsureCategory, Assign (a change in milliunits, answers the new assigned amount). Errors: BudgetRefused { reason }.
