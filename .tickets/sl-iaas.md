---
id: sl-iaas
status: closed
deps: []
links: []
created: 2026-10-30T02:44:28Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Wish Farm counts bills already funded in YNAB categories twice: pay bills from their categories first, read the furthest funded month

Wish Farm's cash was Ready to Assign of the current month, and every bill was charged in full on its due date, so money already assigned to bill categories (assigned ahead, YNAB's way) was ignored while the bills were charged again. After Shane assigned his pay to November, the plan charged all of November against $294 and the Nov 13 pay went to filling the hole; the FHSA missed its deadline.


## Notes

**2026-10-30T02:44:28Z**

Refresh reads YNAB's month list, takes Ready to Assign and each category's balance from the furthest month with money assigned (balances carry forward, so that month holds everything set aside through it), keeps only balances of categories that pay a planned bill (scheduled outflow category, target categories, Spent-from link) and saves them with the cash count. Each linked expense remembers its categories (fundedFrom). The forecast pays each due from its categories first, earliest first; only the rest comes from cash and pay.
