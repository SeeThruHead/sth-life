---
id: bud-uvxo
status: closed
deps: [bud-ar64, bud-wm6m]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Remove a target

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: The target and its progress disappear and stay gone after a reload; needs a TargetRemoved action if missing. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T04:08:14Z**

Proof. Removing was wired with setting targets (bud-wm6m): the editor's Delete sends SetTarget with no target, recorded as v1.TargetRemoved. This ticket adds the scenario. (1) budget:check green, 100% in every suite. (2) e2e 62 passed on desktop and iphone, including 'Removing a target takes it and its progress away for good' (No target set., no Still Needed, no target icon on the row, v1.TargetRemoved stored, still gone after a reload). The scenario passed at first run, since the behaviour already existed. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-uvxo/{desktop,phone}-{1-editing,2-removed}.png. Found from them: on the phone the sheet keeps its scroll so its heading is half hidden; ticketed separately.
