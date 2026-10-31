---
id: bud-wfop
status: closed
deps: []
links: []
created: 2026-10-31T17:41:50Z
type: feature
priority: 1
assignee: Shane Keulen
---
# Sandbox fake plan looks like a real budget in use

Shane (2026-10-31): real category and group names; Wealthsimple accounts: chequing about 8,000 and savings 10,000 and an on-budget FHSA in cash, all savings and FHSA money assigned to the house; a TFSA in tracking; bills roughly what a person in Toronto pays today; only a couple of categories overspent.

## Acceptance Criteria

bun run sandbox:fake opens on that budget with three months of history and scheduled bills; screenshots read.


## Notes

**2026-10-31T17:47:06Z**

Built: apps/suite/tools/sandbox-plan.ts turns a short plan (accounts and final balances, pay, monthly moves, bills, spending, goals, Ready to Assign) into a full YNAB plan the connector serves (per-month files now read by YnabFixtures), so the sandbox copies it through the real copy path. Shane's Hamilton plan lives outside the repo in ~/.config/sth-life/sandbox-plan.json (rounded from his earlier budgeting session: rent 3,000, own hydro, gas and water, phone and internet together, groceries instead of delivery, no car, gym, storage or proposal, Wealthsimple chequing 8,000, savings 10,000 and an on-budget FHSA assigned to the house, a TFSA in tracking); the repo has a generic example. bun run sandbox:fake seeds him as shane. Screenshots read: budget and the chequing register.
