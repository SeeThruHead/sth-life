---
id: bud-60tk
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Reconcile an account to the bank balance

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Entering the bank balance reconciles cleared transactions when they match, or records an adjustment when Shane accepts one; reconciled transactions are locked. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T03:17:06Z**

Proof. (1) budget:check green, 100% in every suite. New action ReconcileAccount (RPC and MCP): the account's cleared balance (cleared and reconciled entries up to today) is checked against the bank's; a match records v1.AccountReconciled, which reconciles and locks every cleared transaction; a difference fails with ReconcileMismatch unless adjust is true, which records a 'Reconciliation Balance Adjustment' (Ready to Assign on a budget account, no category on a tracking one) inside the same event. Handler test covers match, refused mismatch, adjustment and a tracking account; trace pinned; pure tests for clearedBalance, adjustmentFor and reconciledIn. The account header's Reconcile opens a popover: 'Is your cleared balance $X?' Yes reconciles; No asks for the current balance (a form field checked by the shared money schema), shows the adjustment and offers 'Create Adjustment & Finish'. A reconciled transaction's lock does nothing when pressed. Register story reconciles with an adjustment. (2) e2e 48 passed on desktop and iphone, including 'The bank agrees, so the cleared transactions are reconciled and locked' and 'The bank differs, so an adjustment is recorded before reconciling' (adjustment -$4.50, account $950.00, Ready to Assign $695.50, v1.AccountReconciled stored). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-60tk/{desktop,phone}-{1-asking,2-adjusting,3-reconciled}.png. Reviews: effect-review scan clean on changed lines; the fan-in stayed within baselines.
