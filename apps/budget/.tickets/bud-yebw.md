---
id: bud-yebw
status: closed
deps: [bud-ar64, bud-8ldl]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Close an account

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: A zero-balance account can be closed, leaves the sidebar's open list, and shows under closed accounts; needs the action if missing. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T05:47:27Z**

Proof. (1) budget:check green, 100% in every suite. New actions CloseAccount and ReopenAccount (RPC and MCP, traces in test/traces.test.ts, handler tests): closing checks the account is open and that its working balance (Transactions.working) is $0.00, then records v1.AccountClosed; AccountNotEmpty refuses one holding money, AccountClosed and AccountNotFound the rest; reopening records v1.AccountReopened. The account header has Close Account beside Reconcile; on a closed account it shows Reopen Account only, and the page hides Add Transaction. Pressing Close on an account holding money says '<name> holds $X. Bring it to $0.00 before closing it.' without sending anything. Stories: closing and reopening, and the refusal. (2) e2e 80 passed on desktop and iphone, including 'A zero-balance account is closed, kept under Closed, and reopened' (leaves Cash, listed under Closed, takes no new transactions, survives a reload, v1.AccountClosed and v1.AccountReopened reach the server) and 'An account that holds money can't be closed'. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-yebw/{desktop,phone}-{1-refused,2-closed}.png and phone-3-accounts-list.png.
