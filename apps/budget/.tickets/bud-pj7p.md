---
id: bud-pj7p
status: closed
deps: [bud-ar64, bud-rbfo]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Move money between categories

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: From the category's menu, money moves from one category to another; both availables and Ready to Assign are right. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T03:33:51Z**

Proof. The move itself was built with covering overspending (bud-4snt): the available badge opens Move Money, with an amount and a To picker of Ready to Assign and every other category. This ticket adds its scenario. (1) budget:check green, 100% in every suite. (2) e2e 52 passed on desktop and iphone, including 'Moving money to another category, then back to Ready to Assign': $50 from Fun to Groceries (both $150.00, Ready to Assign $700.00, v1.MoneyMoved stored), then $25 from Fun to Ready to Assign (Fun $125.00, Ready to Assign $725.00). The scenario passed at first run, since the behaviour already existed. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-pj7p/{desktop,phone}-{1-moving,2-moved}.png.
