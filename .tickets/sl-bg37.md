---
id: sl-bg37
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
# wish-farm: spending domain (expenses with a life: start, change, end on a date)

Expense: name, amount, cadence (monthly on day D, every two weeks from a date, yearly on a date, one-off), startsOn, endsOn (optional), and a reason the expense ended (cancelled, paid off by wish X, replaced by expense Y). Pure function dueDates(expense, range) listing each day an amount is due, honouring start and end (an expense ended mid-month is not charged on its next due day). Events v1.ExpenseAdded, v1.ExpenseChanged (new amount from a date), v1.ExpenseEnded (date, reason). A debt (consumer proposal, car) is an expense with a balance that a payoff wish can clear.

## Acceptance Criteria

property tests: an expense is never charged after endsOn; changing an amount from a date leaves earlier due dates unchanged; the gym cancelled on the 12th is not charged on the 15th.

