---
id: bud-f1io
status: closed
deps: [bud-ar64, bud-rbfo]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Move to the next month and see what's available carry over

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Next month shows each category's available carried in, overspending reset, and Ready to Assign carried. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T03:24:10Z**

Proof. (1) budget:check green, 100% in every suite. Bug found by the scenario: a month with nothing recorded yet read as all zeros ($0.00 Ready to Assign, nothing carried), because the month read only found a stored rollup for that exact month. Now the repo reads the latest stored month at or before the one shown, and the pure Rollup.carriedTo rolls it forward through the empty months with the existing nextMonth rule (available carries in, overspent categories start at zero, overspending comes out of Ready to Assign). Pure tests: a two-month gap and a fast-check property that carrying never makes or loses money once overspending is taken; server test: December with nothing recorded reads Groceries' $220.00 carried and $700.00 leftover. (2) e2e 50 passed on desktop and iphone, including 'Next month carries available money in and takes overspending from Ready to Assign' (Fun $200.00, Groceries $0.00, Ready to Assign $670.00, also after a reload). (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-f1io/{desktop,phone}-{1-this-month,2-next-month}.png.
