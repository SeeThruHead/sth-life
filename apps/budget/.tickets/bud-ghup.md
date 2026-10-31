---
id: bud-ghup
status: closed
deps: [bud-ar64, bud-8ldl, bud-ek73]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Transfer between two accounts

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Both accounts show the transfer and their balances move; between on-budget accounts it takes no category, to a tracking account it does. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T03:40:32Z**

Proof. (1) budget:check green, 100% in every suite. Saving 'Transfer: <account>' in the register now records the transfer (it was 'not connected yet'): the new register step transferEntry takes the direction from the sign (pure transferDirection: money out goes to the other account, money in comes from it) and passes the editor's category only when the transfer leaves or enters the budget (pure transferPlacementFor); RecordTransfer then records the linked pair. Transfer rows now show 'Transfer: <other account>' as their payee in the register (they showed '—'). Editing an existing transfer is still not connected. Tests: pure tests for both rules, a server test of transferEntry between budget accounts (no category even when one is chosen) and to a tracking loan (category on the budget side), app test. Also replaced Rollup's own months-apart helper with the kernel's monthsBetween. (2) e2e 56 passed on desktop and iphone, including 'Moving money between two budget accounts' (Chequing $800.00, Savings $700.00, Ready to Assign unchanged $1,200.00, v1.TransferRecorded stored, Savings shows 'Transfer: Chequing' $200.00 in Transfer) and 'Paying a tracking account from the budget takes a category' (Car Loan -$7,750.00, Car Payment -$250.00 activity, $50.00 available). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-ghup/{desktop,phone}-{1-entering,2-chequing,3-savings}.png.
