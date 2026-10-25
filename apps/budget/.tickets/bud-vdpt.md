---
id: bud-vdpt
status: in_progress
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Transactions domain: transactions with splits and transfers, cleared and reconciled, monthly assignments


## Notes

**2026-10-25T16:31:44Z**

2026-10-25: pure part (event schemas, appliers, rollup math) can start now; LiveStore wiring waits for framework step 3 (sl-bzcy). Design approved in bud-4cea.

**2026-10-25T17:22:11Z**

2026-10-25: domains/transactions/Events.ts with the approved money events (MoneyAssigned, MoneyMoved, AssignmentsApplied, TransactionRecorded, TransferRecorded, TransactionEdited, TransactionCleared/Uncleared/Flagged/Approved/Moved/Deleted, AccountReconciled, CategoryMerged, PayeeAdded/Renamed, PayeesMerged) and tables transactions_entries, _lines, _assigned, _category_months, _months, _payees, _merged_categories. Every money change rewrites the rollup rows from the earliest month it touched (never later than the month after the last stored one) through the latest month with data, using Ledger.recalculated on top of Rollup. Rules checked where events apply, so offline phones agree: a repeated record is ignored; a transfer is both sides at once, and editing its date or amount or deleting it moves both; uncleared never touches reconciled; moving a transfer side is refused; a transaction recorded against a merged category or payee lands on the one kept. Property test: random record/edit/delete/assign sequences leave the stored months equal to rolling everything again. It found and now guards the gap bug: a change after the last stored month had restarted the roll.
