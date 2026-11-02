---
id: bud-pwdo
status: closed
deps: []
links: []
created: 2026-11-02T01:58:58Z
type: feature
priority: 2
assignee: Shane Keulen
---
# Budget management: several budgets per person, switch between them, and fresh start from an old budget (keeps categories, drops transactions and targets), as YNAB does


## Notes

**2026-11-02T02:52:01Z**

Each budget is its own LiveStore store (the first keeps the person's own store id); budgets_list and budgets_open hold the list and the open one, cached in memory for routing. Routing used to read SQL inside the handler transaction, and that left the test services hanging at shutdown after a refused record (a LiveStore or sqlite interaction not chased further); the in-memory map avoids it. The map is updated inside the transaction, so a rollback after it changes would point at a budget that was never kept, which opens as empty until the next switch. The YNAB copy remembers its budget (ynab_copies.budget_id, null meaning the first) and syncs into it whatever is open.
