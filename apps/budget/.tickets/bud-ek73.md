---
id: bud-ek73
status: closed
deps: [bud-ar64]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Open a tracking account

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: The account appears under tracking accounts with its balance; Ready to Assign does not change. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:46:48Z**

Proof. (1) budget:check green at 100%: Account.test covers openedAs (tracking is kind other, off budget; every other type on budget as its own kind) and accountTypeFrom; shell update test sends the chosen type with AddAccount; the 'Adding an account' story picks a type. (2) e2e 36 passed on desktop and iphone, including 'A tracking account holds its balance outside the budget': House opened as Tracking with $500,000.00 shows that balance, is listed under Tracking, Ready to Assign stays $0.00, and the server stores the phone's v1.AccountOpened. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-ek73/phone-1-adding.png (Account type picker on the phone) and desktop-2-tracking.png (TRACKING group with House $500,000.00, Ready to Assign still $1,000.00 from Chequing).
