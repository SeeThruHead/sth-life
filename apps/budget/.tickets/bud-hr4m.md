---
id: bud-hr4m
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Delete a transaction

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: It leaves the register and every balance it touched returns to what it was. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:23:55Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; the register's update test covers DeletedEdit (deletes the row being edited, nothing while adding); the app test covers the menu's Delete sending DeleteEntries and nothing when no row is selected; the register story asserts Delete shows when editing and not when adding. (2) Real behaviour: bun run test:e2e, 30 scenarios passed on desktop and iphone, including 'Deleting a transaction puts every balance back' (Corner Store gone, Chequing $1,000.00, Groceries $0.00 activity and $300.00 available, server stores v1.TransactionDeleted, still after reload). Drove the stack with ~/tmp/ralph/bud-27dj/bud-hr4m/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-hr4m/{desktop,phone}-{1-editing,2-deleted,3-budget}.png. Added a Delete button to the transaction editor for an existing row, because the phone had no other way to delete; the desktop right-click menu's Delete now works too.
