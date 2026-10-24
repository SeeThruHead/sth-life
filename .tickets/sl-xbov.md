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

**2026-10-24T04:37:14Z**

Layering (Shane, 2026-10-24): (1) YnabClient, a thin typed client of YNAB's API (/plans/...): Schema-decoded responses, typed errors, the token passed in; it knows nothing about wish-farm, so it lives in packages/ynab. (2) A Budget interface in wish-farm: what wish-farm needs from any budget, regardless of the source's API: cash available, expense targets (amount, cadence, day), scheduled inflows and outflows, wish-group categories with balances, and the writes (set or clear a target, move a category's transactions, move a category to a group, create a category). (3) Adapters that conform each source to Budget: YnabBudget imports YnabClient and maps YNAB's shapes (milliunits, goal cadences, schedules) into Budget's; later SthBudget does the same over the budget app's RPC client. Swapping sources never touches the planner.
