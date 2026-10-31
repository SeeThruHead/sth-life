---
id: bud-443r
status: closed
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


## Notes

**2026-10-31T05:59:50Z**

Proof. (1) budget:check green, 100% in every suite. New action AutoAssign (transactions feature, RPC and MCP, trace in test/traces.test.ts, handler test): it checks the month, reads the categories with their targets and the month, works out with BudgetMonth.autoAssignments the categories the chosen kind changes (underfunded, assignedLastMonth, spentLastMonth, resetAssigned, resetAvailable; categoryIds limits it, empty means all) and records them as one v1.AssignmentsApplied; nothing is recorded when nothing changes. The Assign menu's Assigned Last Month and Spent Last Month are now live too (when there is a last month), and the menu and the inspector's Auto-Assign rows run on the phone's store. (2) e2e 84 passed on desktop and iphone, including 'Underfunded fills each target, and the resets take it back' (Ready to Assign follows, v1.AssignmentsApplied reaches the server, survives a reload) and 'Last month's assigned and spent amounts carry into the next month'. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-443r/{desktop,phone}-{1-menu,2-assigned-last-month}.png.
