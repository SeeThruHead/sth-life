---
id: bud-443r
status: open
deps: [bud-pj7p]
links: []
created: 2026-10-31T00:56:11Z
type: task
priority: 3
assignee: Shane Keulen
parent: bud-27dj
---
# Auto-assign and reset: underfunded, assigned last month, spent last month, reset assigned and reset available

The budget screen's Auto-Assign panel and the Assign menu send AutoAssign; they still say 'That isn't connected yet'. Wire them to a step that applies the BudgetMonth autoAssigned result as one v1.AssignmentsApplied event. Scenario first, as the epic describes.

## Acceptance Criteria

Scenario: with targets and last month's numbers, each auto-assign option sets the assignments YNAB would, Ready to Assign follows, and the server stores v1.AssignmentsApplied; passes on desktop and iphone; budget:check green; screenshots read.

