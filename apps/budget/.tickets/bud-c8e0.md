---
id: bud-c8e0
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Clear and unclear a transaction, and flag one

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Cleared and working balances update; the flag colour shows and can be removed. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:23:55Z**

Found while deleting (bud-hr4m): on the phone the register rows have no checkbox and no menu, so clearing and flagging have no way in. Give the phone a way (the editor or a long-press) as part of this ticket.

**2026-10-31T01:35:22Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; server test: recordEntry and editEntry carry the flag; app tests: the menu's Cleared and Flag send SetCleared and FlagEntries, Duplicate still says not connected; editor tests: the flag choice is kept, an unknown value reads as no flag; the register story picks a flag. (2) Real behaviour: bun run test:e2e, 34 scenarios passed on desktop and iphone, including 'Clearing and unclearing a transaction' (mark toggles; header $954.50 cleared and $0.00 uncleared, then back to $1,000.00 and -$45.50; server stores v1.TransactionCleared and v1.TransactionUncleared) and 'Flagging a transaction and taking the flag off' (red flag shown, server stores v1.TransactionFlagged, No flag removes it). Drove the stack with ~/tmp/ralph/bud-27dj/bud-c8e0/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-c8e0/{desktop,phone}-{1-cleared,2-flagging,3-flagged}.png. The phone way in: tapping the cleared mark toggles it (it was already a button), and the transaction editor now has a flag picker (No flag, Red flag, ...), so flags work on the phone and can be set while entering.
