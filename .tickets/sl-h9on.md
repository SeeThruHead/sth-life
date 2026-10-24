---
id: sl-h9on
status: closed
deps: [sl-crb3]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [domain]
---
# wish-farm: wishes domain (items, priority, deadline, dependencies, payoff link)

Wish: name, cost, priority (a dense order, reordering is one event), optional deadline date (Savings by Dec 31) with deferrable flag, after (wishes that must be funded first), optional paysOff: an expense id whose remaining balance is the cost and which ends the day the wish is funded. Fun money is not a wish; it is a monthly expense. Bought: the actual purchase recorded with its date and price, which removes the wish from the plan and keeps history. Events v1.WishAdded, v1.WishChanged, v1.WishesReordered, v1.WishBought, v1.WishDropped.

## Acceptance Criteria

100% covered concept tests; a wish that pays off an expense has its cost derived from that expense's balance, never typed twice.

