---
id: sl-j22o
status: open
deps: [sl-sqf2, sl-wg53, sl-rswp]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [migration]
---
# wish-farm: bring Shane's plan in and retire wish-farm-planner

Load ~/.config/wish-farm.json into the app through the MCP tools (or a one-off tools/ script): the pay schedule from cra-payroll at 296k with CPP/EI maxed, the expenses as individual lines (rent, storage, gym with its July end, delivery, car and proposal as debts with balances, parking, fun money 2000), the lump sums, the wishes with Savings as a Dec 31 deadline and the debt payoffs linked to their expenses. Compare the Timeline against the last wish-farm-planner run and explain each difference. Then archive ~/code/wish-farm-planner with a README pointer and deprecate the npm package; cra-payroll stays.

## Acceptance Criteria

The Timeline shows debt-free in early 2027 and the buffer fund after; Shane agrees the dates; wish-farm-planner's repo is archived.

