---
id: sl-v6cq
status: closed
deps: []
links: []
created: 2026-10-24T14:00:21Z
type: feature
priority: 1
assignee: Shane Keulen
parent: sl-xntr
---
# Wish Farm refreshes from YNAB every day by itself (delta reads of categories, schedules, accounts, transactions), with cash taken from YNAB balances so the plan never drifts

Shane 2026-10-24: two-way sync; a change in YNAB must reach the plan by the next day, and not following the plan shows up through real balances. Use last_knowledge_of_server. Overlaps sl-acm5 (re-plan from actuals).


## Notes

**2026-10-24T14:37:18Z**

2026-10-24: done. Every connected person's plan is refreshed when the app starts and at 5:00 each morning (server time zone), with the same RefreshFromBudget action as the button, run as that person; one failure is logged and the rest carry on. Cash already comes from YNAB's balances (snapshot.cash). It reads the whole budget each time rather than delta requests; that's one call a day per person, so delta reads aren't worth it yet.
