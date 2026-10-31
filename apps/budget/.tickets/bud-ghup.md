---
id: bud-ghup
status: open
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

