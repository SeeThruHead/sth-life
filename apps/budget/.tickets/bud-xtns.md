---
id: bud-xtns
status: closed
deps: []
links: []
created: 2026-12-12T10:39:26Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Agents read a month's budget: assigned, spent and available per category

Shane's assistant can't answer 'how much is left for eating out': the MCP tools show transactions but not what each category has assigned or has left. Add a GetMonth query (RPC and MCP) that returns a month's groups and categories with assigned, activity and available, plus Ready to Assign; month defaults to this month; hidden categories left out.


## Notes

**2026-12-12T10:44:50Z**

GetMonth (RPC and MCP, features/money) returns { month, readyToAssign, groups: [{ groupId, name, categories: [{ categoryId, name, assigned, activity, available }] }] } for the shown groups and categories; month defaults to the person's current month. The join lives in features/money/MonthView.ts; BudgetMonth.ts gains features/money as a third consumer in lint/fan-in.json.
