---
id: sl-wtwe
status: closed
deps: [sl-nb0x, sl-bg37, sl-h9on]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 0
assignee: Shane Keulen
parent: sl-xntr
tags: [domain, core]
---
# wish-farm: timeline domain, the day stepper (pure)

The planner itself, a pure fold over days from today to a horizon (default 36 months). Each day in order: add paycheques and lump sums landing that day to cash; pay every expense due that day; then allocate the remaining cash to wishes: non-deferrable deadline wishes take their fixed slice first, then wishes in priority order whose dependencies are funded, each funded the moment cash covers it, with a deadline check that pauses lower wishes when a deadline wish would otherwise miss; a wish that pays off an expense ends that expense from that day, so the next due date is not charged. Output: a Ledger (per day: cash in, expenses paid, wish contributions, cash on hand), per wish its funded day, and per payday what to assign to which wish (the budget-category instruction). Hold the cash floor (minimum cash on hand) as a setting so a cheque is never fully allocated on payday.

## Acceptance Criteria

Property tests with Schema arbitraries: money is conserved (cash in equals expenses plus wish contributions plus cash on hand, every day); wishes without deadlines are funded in priority order; a deadline wish is funded on or before its deadline whenever total cash allows, else flagged; an expense paid off by a wish is never charged after the funded day; adding a lump sum never delays any wish. Replays Shane's current config and reproduces the dates the wish-farm-planner gave within one paycheque, with the differences explained by the day stepping.

