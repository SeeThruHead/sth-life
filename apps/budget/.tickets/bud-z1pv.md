---
id: bud-z1pv
status: closed
deps: [bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 3
assignee: Shane Keulen
parent: bud-27dj
---
# Report: net worth over time on real data

The report screen already exists in Storybook with sample data; read it from the person's store. Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: opening it with known transactions shows numbers where each month's assets, debts and net worth match known account balances. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T06:44:58Z**

Proof. (1) budget:check green, 100% in every suite. Net worth joins the Report switcher (now Balances, Net worth, Spending, short enough for one line on the phone) and is built from the same month-end balances as Balance over time (netWorthFrom: netWorth over every month from the budget's first to this one), with assets, debts, debt ratio and the change from the month before; its own choices are kept in the session. (2) e2e 92 passed on desktop and iphone, including 'Net worth adds what the accounts hold and takes away what is owed' (Chequing $1,000, Savings $500, a Visa owing $300: net worth $1,200.00, assets $1,500.00, debts $300.00). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-z1pv/desktop-1-net-worth.png (first run) and phone-1-net-worth.png.
