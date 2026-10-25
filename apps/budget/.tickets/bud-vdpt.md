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

**2026-10-25T17:34:16Z**

Scheduled transactions (in the transactions domain, since entering one records a transaction): Schedule.ts with Once, every N days, every N weeks, every N months (monthly through every other year) and twice a month on two explicit days, each falling on the last day of a shorter month; dueBetween and nextOn. Events ScheduleSaved, ScheduleRemoved and ScheduledEntered (one per schedule and day, entered unapproved; a repeat is ignored). Still to do: transfer schedules, and the server job that enters what is due each day (needs framework step 3's jobs).

**2026-10-25T17:38:11Z**

Account balances by month (transactions_account_months, from the approved design): each account's cleared and working balance at the end of every month it has rows for, rewritten from the earliest month a record, transfer, edit, delete, clear, unclear or move touches. The starting balance is the latest stored row before that month, so a gap between rows still carries correctly. Reads take the latest row at or before a month. Transactions now store their month so SQL needs no date functions. The property test also checks every stored balance against a straight sum of the account's transactions. Payee-by-month rollups wait for the payee report (bud-7urv).
