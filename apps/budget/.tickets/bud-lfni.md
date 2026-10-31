---
id: bud-lfni
status: closed
deps: [bud-ar64]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Add a category group and a category

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: Both appear on the budget in order, with $0.00 assigned, activity and available. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T00:52:00Z**

Proof. (1) Checks: bun run moon run budget:check passed, 100% coverage; app update test covers AddGroup and AddCategory being sent. (2) Real behaviour: bun run test:e2e, 16 scenarios passed on desktop and iphone, including 'Adding a category group and a category' (Bills then Rent with $0.00 assigned, activity and available; the server stores the phone's v1.GroupAdded and v1.CategoryAdded; still there after reload) and 'A category needs a name'. Drove the stack with ~/tmp/ralph/bud-27dj/bud-lfni/drive.ts. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-lfni/{desktop,phone}-{1-group,2-name-required,3-categories}.png. Found and fixed: on the phone, focusing a popover's input scrolled the whole page sideways before the popover was moved on screen; inputs in the budget screen and the register now focus without scrolling.
