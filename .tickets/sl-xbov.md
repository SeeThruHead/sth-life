---
id: sl-xbov
status: open
deps: []
links: []
created: 2026-10-24T04:17:32Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# wish-farm: budget connection with a YNAB adapter (read side)

One Budget interface in wish-farm, two adapters: YNAB (the user's token, entered in Settings, stored encrypted server-side) and later the sth-life budget app over its RPC client; none connected means standalone. Read: cash = Ready to Assign; expenses = every category with a target (yearly targets as monthly twelfths); named expenses (ones the plan tracks, like the car loan, Landlord, rent, Storage unit, Vehicle) stay named and are taken out of a single rolled-up 'Other budget targets' expense; wish progress = balance of each Wish Farm category.


## Notes

**2026-10-24T04:26:06Z**

Shane, 2026-10-24: use YNAB scheduled transactions for timing and cadence (YNAB already works them out: a car loan payment every other week, pay twice a month, a monthly side income). Scheduled inflows become income, including recurring non-pay income (a side income), which wish-farm can't model yet; scheduled outflows give each named expense its day and cadence; targets give the amounts. Hand-entered cadence stays for people with no budget connected.
