---
id: bud-rj9v
status: closed
deps: []
links: []
created: 2026-11-01T06:38:21Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Ready to Assign is one figure for the whole budget: money assigned in a later month is counted in every earlier month, so budgeting ahead and then overspending shows the truth

## Design

Today each month's Ready to Assign ignores later months' assignments: with 5,000 assigned in December and 300 overspent in November, November shows its own figure and December shows -300. Shown Ready to Assign for month m becomes the rollup's figure for the latest month with any assignment or activity at or after m (money not assigned in any month). Tests first pin the current behaviour for: assigning ahead, then overspending the current month by cash and by card.

## Acceptance Criteria

Assign 5,000 in December out of 5,000 ready; overspend 300 cash in November: every month shows Ready to Assign -300 with 'assigned more than you have'; covering November's 300 from a December category brings every month back to 0.

