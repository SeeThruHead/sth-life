---
id: sl-xntr
status: open
deps: []
links: []
created: 2026-10-23T23:40:58Z
type: epic
priority: 1
assignee: Shane Keulen
parent: sl-smlr
---
# apps/wish-farm: wish planner as a life app (wish-farm-planner rebuilt on the sth-life stack)

Replace ~/code/wish-farm-planner with a life app: a day-by-day planner that walks forward from today, lands each paycheque and lump sum on its day, pays each expense on its due day, and funds wishes in priority order the day the cash is there. Expenses have a life: they start, change and end on dates (gym cancelled, car paid off), and a payoff wish ends its expense the day it is funded. FoldKit UI in the habits style, LiveStore data, Effect RPC and MCP so an agent can configure it. cra-payroll stays a CLI; the app imports its per-paycheque JSON. Built as its own app slice so it can be folded into budget later (wish categories become budget categories).

## Acceptance Criteria

Shane's current wish-farm.json is in the app; the Timeline page shows the day each wish is funded and when each debt's payment stops; an agent can add a wish and a lump sum over MCP; wish-farm-planner is archived with a pointer.


## Notes

**2026-10-23T23:47:47Z**

Shane 2026-10-23: name is wish-farm (apps/wish-farm). The UI takes habits' look (theme, components, StyleX) but not its UX; it is a configuration and timeline app, mostly driven over MCP. Domains are services with repositories and layers like habits, concept modules pure. Fun money as an expense and the cash floor as a setting confirmed, open to change later.

**2026-10-24T00:54:49Z**

Income, expenses, wishes and the timeline are concept modules of one domain, plan (src/domains/plan), not four domains: house/boundaries forbids a domain importing another, and the day stepper needs all three. Money is integer cents (kernel/Money.ts); calendar maths (day of month, weekends, last day) in kernel/Calendar.ts.
