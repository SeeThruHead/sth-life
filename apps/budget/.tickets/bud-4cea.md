---
id: bud-4cea
status: closed
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Event design: configuration and transactions events, milliunits, reviewed with Shane before code


## Notes

**2026-10-25T16:10:20Z**

Draft for Shane at ~/tmp/investigations/bud-4cea/design.html: seven decisions (sharing, payee list, assigned-amount conflicts, deleting categories, YNAB history import, scheduled entries, one currency) with recommendations, plus the full event list. Waiting on his answers.

**2026-10-25T16:30:20Z**

2026-10-25 Shane approved the design (draft at ~/tmp/investigations/bud-4cea/design.html). Core: private LiveStore events for every change, phone actions included; one store per budget synced to every device and the server; derived tables, with no replay on load (LiveStore keeps built state; only a new device or a table change rebuilds); monthly rollups (budget_category_months, budget_months, budget_account_months, budget_payee_months); a past-month edit recalculates every later month for what it touched; published events (v1.CategoryAvailableChanged, v1.TransactionEntered/Changed/Removed, v1.AccountReconciled) plus public RPC. The event list on the page is approved as is.
Decisions: no budget sharing (one owner). Payees are a named list like YNAB (add, rename, merge), importable from YNAB. Two offline edits to one assigned amount: last edit wins; MoneyMoved always applies both. Deleting a category with history asks where its money and transactions go (CategoryDeleted with a replacement); hiding stays. No full YNAB history import now. Scheduled transactions are entered by the server on their day, unapproved until Shane approves. Bank Feed integration as proposed. One currency per budget (CAD), fixed at creation.
Open: the precise public RPC rule (Shane: anything read from derived tables is a stale copy; a command appending an event inside a transaction is not). Being agreed with life-architect and written into docs/architecture.md.

**2026-10-25T16:31:44Z**

Public RPC rule agreed with life-architect and written into docs/architecture.md (How apps talk to each other): a read is always a copy, only a command is consistent; commands carry a caller-chosen id for dedupe, a precondition when they rest on what was seen, and go out through the caller's outbox; offline-safe rules are re-checked where events are applied; query RPC only for summaries too big to send. Design complete; closing.
