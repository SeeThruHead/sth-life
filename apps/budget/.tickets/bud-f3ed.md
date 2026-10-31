---
id: bud-f3ed
status: closed
deps: [bud-ar64, bud-8ldl]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Record income to Ready to Assign

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: An inflow categorised Ready to Assign raises the account balance and Ready to Assign. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T01:16:47Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage (no new code: income already went through RecordEntry with the ReadyToAssign placement; this ticket adds its scenario). (2) Real behaviour: bun run test:e2e, 28 scenarios passed on desktop and iphone, including 'Recording income to Ready to Assign' (Employer $2,000.00 inflow, Chequing $3,000.00, Ready to Assign $2,700.00 with $300.00 already assigned, server stores v1.TransactionRecorded). Drove the stack with ~/tmp/ralph/bud-27dj/bud-f3ed/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-f3ed/{desktop,phone}-{1-entering,2-register,3-ready}.png. Fixed in the e2e steps: 'Ready to Assign is' now opens the budget first, so it reads the right screen on desktop.
