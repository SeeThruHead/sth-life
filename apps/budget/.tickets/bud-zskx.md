---
id: bud-zskx
status: closed
deps: [bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 3
assignee: Shane Keulen
parent: bud-27dj
---
# Report: income vs expense on real data

The report screen already exists in Storybook with sample data; read it from the person's store. Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: opening it with known transactions shows numbers where the table's monthly income, spending per category and net match known transactions. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T06:51:53Z**

Proof. (1) budget:check green, 100% in every suite. Income comes from the register already on the phone: IncomeExpense.incomeOf takes money into Ready to Assign, by payee and month, and leaves out starting balances (the 'Starting Balance' payee, now one shared startingPayee), transfers and spending; incomeExpense takes any income key now. The Income report (fourth in the switcher) sets that income against each category's monthly activity for every month from the budget's first to this one (incomeExpenseFrom), with totals, net income and the savings ratio; its collapsed groups are kept in the session. (2) e2e 94 passed on desktop and iphone, including 'Income vs expense sets each month's income against its spending' (Employer $3,000.00, Groceries $200.00, Net Income $2,800.00, no Starting Balance row). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-zskx/{desktop,phone}-1-income-expense.png.
