---
id: bud-nfiq
status: closed
deps: [bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 3
assignee: Shane Keulen
parent: bud-27dj
---
# Report: balance over time per account on real data

The report screen already exists in Storybook with sample data; read it from the person's store. Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: opening it with known transactions shows numbers where each account's line reads the known end-of-month balances, with the month header totals. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T06:28:06Z**

Proof. (1) budget:check green, 100% in every suite. Reports are reachable now: a Reports link in the desktop sidebar (under Budget) and a Reports tab on the phone, a new Reports destination. The budget read carries each account's month-end balances (Transactions.balances over transactions_account_months, in BudgetView.balances), and the Balance over time report draws one line per open account from the budget's first month to this month, carrying each balance forward (reportSeries); the account and option toggles are kept in the session. A single month draws as a flat line (lineChart). (2) e2e 88 passed on desktop and iphone, including 'Balance over time reads each account's balance at the end of the month' (Chequing $800.00 and Savings $500.00 after a $200 purchase, $1,300.00 total, $800.00 with Savings hidden, the same after a reload). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-nfiq/{desktop,phone}-1-report.png.
