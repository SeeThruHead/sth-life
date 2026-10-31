---
id: bud-2gqz
status: closed
deps: [bud-ar64, bud-8ldl, bud-lfni]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Record a spending transaction in a category

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Entered in the register with date, payee, category, memo and outflow; the account balance and the category's activity and available change. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:08:24Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; server test for recordEntry (finds or adds the payee by name, none when blank, trims the memo); app tests: Save in an account or All Accounts sends RecordEntry, a transfer, an edit or no open account still say not connected (their own tickets). (2) Real behaviour: bun run test:e2e, 22 scenarios passed on desktop and iphone, including 'Recording spending in a category' (uncleared Corner Store $45.50 in Groceries with memo; Chequing $954.50; Groceries $300.00 assigned, -$45.50 activity, $254.50 available; Ready to Assign $700.00; server stores v1.TransactionRecorded; still right after reload). Drove the stack with ~/tmp/ralph/bud-27dj/bud-2gqz/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-2gqz/{desktop,phone}-{1-entering,2-register,3-budget}.png. Found and fixed: the account header showed balances without their sign ($45.50 Uncleared for an outflow); cleared, uncleared and working now keep it.
