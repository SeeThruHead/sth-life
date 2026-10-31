---
id: bud-4snt
status: closed
deps: [bud-ar64, bud-2gqz, bud-rbfo]
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Cover overspending from another category

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: A category spent past its available shows overspent; covering it from another category brings it to $0.00 available. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T03:01:07Z**

Proof. (1) budget:check green, 100% in every suite. The available badge's popover was a 'Coming soon' placeholder; it now moves money for real: an overspent category is covered From a chosen place (Ready to Assign or another category, each shown with its available), a category with money moves To one; the amount starts at the overspent or available amount and can be changed; Move sends the existing MoveMoney action through the phone's store. The direction rule is moveEnds in the Assigning domain module, and BudgetMonth.movedMoney has a fast-check property: Ready to Assign plus every category's available never changes. Page tests cover covering, moving spare money, nothing to move, moving to itself; the popover story covers and cancels. (2) e2e 44 passed on desktop and iphone, including 'Covering an overspent category from another one': Groceries -$30.00 and '1 Overspent', covered from Fun -> Groceries $130.00 assigned, $0.00 available; Fun $170.00; Ready to Assign unchanged $700.00; v1.MoneyMoved stored; holds after reload. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-4snt/{desktop,phone}-{1-overspent,2-covering,3-covered}.png, sheet budget--popovers.png. Fixed while building: the amount field saved on blur, which closed the popover when the picker was used. Reviews: effect-review scan hits only pre-existing component lines; fan-in kept (the page gets Budgeted through Assigning, the app takes the page's Move schema). The 'Move money between categories' ticket (bud-pj7p) can now be proven with its own scenario on this popover.
