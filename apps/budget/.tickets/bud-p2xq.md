---
id: bud-p2xq
status: closed
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Kernel: money (milliunits), months, days; budget math in pure modules with property tests


## Notes

**2026-10-25T16:57:53Z**

2026-10-25: domains/transactions/Rollup.ts: the month-to-month chain behind the monthly rollup tables (bud-4cea). Per category: carried = last month's available if positive, available = carried + assigned + activity. Cash overspending (negative available) resets to zero next month and comes out of next month's Ready to Assign. Ready to Assign = carried Ready to Assign - last month's overspending + inflows - assigned. rollForward recalculates from an edited month onward. Property tests (fast-check): money is never created or lost (Ready to Assign + all available = inflows + activity so far, every month), and rolling forward from an edited month equals rolling everything again. Mutation check: dropping the overspending deduction fails both, shrunk to a single overspent milliunit. Not yet: credit card payment categories, which have their own overspending rule.

**2026-10-25T17:04:17Z**

Credit card payment categories, still to do: spending on a card moves the funded part from the category into the card's payment category; credit overspending is new debt and should not come out of next month's Ready to Assign, unlike cash overspending. YNAB's exact split for a category overspent by both cash and credit spending isn't confirmed (its help pages wouldn't load). Verify against Shane's real YNAB months (his Visa) through packages/ynab before writing it, rather than from memory.

**2026-10-25T17:44:49Z**

Closed 2026-10-25: money in milliunits, months, the month-to-month chain (Rollup), lines and month entries (Ledger), the screen's month from stored rollups, all with property tests (money never created or lost; rolling forward equals rolling everything again). Credit cards split out to bud-o74r: Shane's YNAB budget has never had a credit card account (checked through the API), so nothing he uses needs them now.
