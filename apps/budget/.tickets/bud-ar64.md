---
id: bud-ar64
status: closed
deps: []
links: []
created: 2026-10-31T00:17:26Z
type: task
priority: 1
assignee: Shane Keulen
parent: bud-27dj
---
# Budget's screens read the person's LiveStore store and its actions run on the phone and sync, with the app shell's navigation to the budget, each account and the reports

Foundation for every action ticket. Follow how Habits runs steps on the phone's store (framework LocalStore, SyncTransport) and reads its screens from LiveStore queries. Budget page shows the real month from the store (empty state for a new person). Shell lists accounts and the reports. e2e support: sign up, create the budget, helper steps reused by later scenarios. Supersedes bud-r9o7 and bud-uxhn.

## Acceptance Criteria

Scenario: a new person signs up, creates a budget and sees this month's empty budget with Ready to Assign $0.00; after a reload it is still there and the server's store has v1.BudgetCreated. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T00:33:48Z**

Proof. (1) Checks: bun run moon run budget:check lint:check passed, 100% coverage in pure, logic, server and components; platform, framework and habits logic suites passed after the lint layout change (one flaky Runner restart test, ticketed sl-069f, passed on rerun). (2) Real behaviour: bun run test:e2e, 10 scenarios passed on desktop and iphone, including 'A new account starts a budget and sees this month with nothing to assign' (sign up, Create budget, $0.00 Ready to Assign, the server stores the phone's v1.BudgetCreated, still there after reload) and 'A budget needs a name'. Drove the e2e stack with ~/tmp/ralph/bud-27dj/bud-ar64/drive.ts on desktop 1440 and iPhone 14: start page, name required, October 2026 budget, reload, All Accounts, Settings. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-ar64/{desktop,phone}-{1-start,2-name-required,3-budget,4-accounts,5-settings}.png. Found and fixed: desktop Settings had no padding inside the new layout. Not yet connected (each has its own ticket): every budget-screen and register action other than stepping the month shows 'That isn't connected yet.'
