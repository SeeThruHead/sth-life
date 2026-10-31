---
id: bud-rbfo
status: closed
deps: [bud-ar64, bud-lfni]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Assign money to a category

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Assigned and available rise, Ready to Assign falls by the same amount, and survive a reload. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T00:56:01Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; app update test covers Assign being sent. (2) Real behaviour: bun run test:e2e, 20 scenarios passed on desktop and iphone, including 'Assigning money moves it from Ready to Assign into the category' ($400.00 assigned and available, Ready to Assign $600.00, server stores the phone's v1.MoneyAssigned, still right after reload) and 'Assigning again replaces what was assigned' ($250.00, Ready to Assign $750.00). Drove the stack with ~/tmp/ralph/bud-27dj/bud-rbfo/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-rbfo/{desktop,phone}-{1-typing,2-assigned}.png.
