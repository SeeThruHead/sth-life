---
id: bud-pllb
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Edit a transaction's date, payee, amount, category and memo

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Each edit shows in the register and moves the balances and month numbers, including a date moved into another month. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:14:03Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; server test: editEntry clears a blank payee, trims the memo and changes date and amount; app test: saving an existing row sends EditEntry. (2) Real behaviour: bun run test:e2e, 26 scenarios passed on desktop and iphone, including 'Changing a transaction's payee, amount, category and memo' (Market $60.00 in Rent, Chequing $940.00, Groceries back to $0.00 activity and $300.00 available, Rent -$60.00, server stores v1.TransactionEdited) and 'Moving a transaction into next month' (this month's Groceries activity returns to $0.00; next month shows -$45.50 and $254.50 available carried in). Drove the stack with ~/tmp/ralph/bud-27dj/bud-pllb/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-pllb/{desktop,phone}-{1-editing,2-edited,3-budget}.png. Transfers still edit nowhere; that is bud-hr4m.
