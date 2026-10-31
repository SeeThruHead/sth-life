---
id: bud-8ldl
status: closed
deps: [bud-ar64]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Open an on-budget account with a starting balance

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: The account appears in the sidebar with its balance, the starting balance is a cleared inflow to Ready to Assign, Ready to Assign rises by it. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T00:42:08Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage in every suite; new server tests: OpenAccount with a balance records a cleared Starting Balance to Ready to Assign (on budget) or uncategorised (tracking), none for a zero balance, dated on the budget's first day when it starts later. (2) Real behaviour: bun run test:e2e, 12 scenarios passed on desktop and iphone, including 'Opening an account with a starting balance puts the money in Ready to Assign' (sidebar shows $1,250.00, Ready to Assign $1,250.00, the server stores the phone's v1.AccountOpened and v1.TransactionRecorded, register row cleared Starting Balance, still there after reload). Drove the stack with ~/tmp/ralph/bud-27dj/bud-8ldl/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-8ldl/{desktop,phone}-{1-adding,2-account,3-ready,4-register}.png. OpenAccount (RPC and MCP) now takes an optional balance; the starting balance lives in the Transactions service (startingBalance) and writes the payee and transaction in one commit.
