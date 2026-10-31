---
id: bud-wm6m
status: closed
deps: [bud-ar64, bud-lfni]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Set a target and see it underfunded, then funded

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Monthly, weekly, by-date and balance targets can be set from the inspector; progress shows the amount still needed, then Funded once assigned. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T04:04:40Z**

Proof. (1) budget:check green, 100% in every suite. Saving a target from the inspector was not connected; new action SetTarget (RPC and MCP; target null removes it) records v1.TargetSet or v1.TargetRemoved through Configuration.setTarget; handler test sets and clears a target and refuses an unknown category; trace pinned; app test. Two bugs found by the scenario and fixed: (a) the row under a category said 'Funded' when less than the target was assigned (status rule ignored the shortfall; the badge and inspector already said underfunded), now '$X more needed'; the old test expectation that contradicted the badge was corrected. (b) at a 1280-wide window the inspector floated over the Assigned and Available columns, so assigning with it open was blocked; it now sits beside the table from an 880px content area (was 1060). (2) e2e 60 passed on desktop and iphone, including 'A monthly target needs money until it is funded' (Still Needed $1,200.00, v1.TargetSet stored, 100% funded after assigning) and 'Weekly, yearly and balance targets can be set too'. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-wm6m/{desktop,phone}-{1-editing,2-underfunded,3-funded}.png and probe-2.png (1280 wide, side by side).
