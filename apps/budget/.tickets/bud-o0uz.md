---
id: bud-o0uz
status: closed
deps: [bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 3
assignee: Shane Keulen
parent: bud-27dj
---
# Report: spending by category on real data

The report screen already exists in Storybook with sample data; read it from the person's store. Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: opening it with known transactions shows numbers where the chart's totals and shares per category match known transactions for the chosen months. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T06:35:55Z**

Proof. (1) budget:check green, 100% in every suite. The budget read carries each category's activity per month (Transactions.activity over transactions_category_months, in BudgetView.activity); the Reports page has a 'Report' switcher (Balance over time, Spending by category) kept in the session, and Spending by category is built from that activity for every month from the budget's first to this one (spendingFrom: incomeExpense then spendingReport), by group and, on opening a group, by category, with donut and bars. (2) e2e 90 passed on desktop and iphone, including 'Spending by category totals each group and category from the purchases' ($250.00 spent, Bills $200.00 80%, Fun $50.00 20%, then Bills: Groceries $200.00 100%). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-o0uz/{desktop,phone}-1-groups.png and phone-2-bills.png.
