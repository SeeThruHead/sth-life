---
id: sl-sp5k
status: open
deps: []
links: []
created: 2026-10-24T04:17:32Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# wish-farm: drive the budget's Wish Farm group from the plan, with confirmation

Propose, then apply on the user's OK: a target on the current wish (amount and date from the plan), retarget when the plan moves, and when a wish's category is spent in full move its transactions to Discretionary, move the category to 'Wishes Funded', mark the wish bought and target the next one. Wish List holds someday items; moving one into Wish Farm adds it to the plan. YNAB's API can't hide or delete categories, hence the Complete group.


## Notes

**2026-10-24T06:18:06Z**

Read side done: RefreshFromBudget returns targets {changes, missing, extra} for the Wish Farm group (wishes funded next get cost by funded day; other targets cleared; names match ignoring case, quotes and a trailing ' - price'), shown in Settings under the refresh report. Not built: applying them. YNAB's PATCH category takes goal_target (null clears) and goal_target_date, but a target set that way comes out as cadence 1 (monthly, due on that date), not a one-off (cadence 0, which the API can't create): Annual fees, Tablet and Sunglasses were set this way on 2026-10-24. Applying waits for Shane to decide whether repeating monthly targets are acceptable.
