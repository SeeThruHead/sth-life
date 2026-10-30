---
id: bud-xmfu
status: open
deps: []
links: []
created: 2026-10-30T23:26:32Z
type: epic
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Budget copies YNAB: one-time start on November 1 and an hourly sync that keeps it exactly like YNAB

Budget runs next to YNAB as a copy. It starts on November 1, 2026 from what YNAB holds: accounts, category groups, categories (order, hidden, notes, targets), payees, each account's balance at the end of October 31 and what each category carries into November. Every hour it makes Budget match YNAB: transactions dated November 1 or later (splits, transfers, cleared, approved, flags, memos), assignments for November onward, scheduled transactions. YNAB is read only through the ynab connector, with the connection Wish Farm already made for the same Pocket ID person. After each sync an audit compares every account balance, every category and Ready to Assign, and lists what differs.

