---
id: sl-ks0u
status: open
deps: [sl-rlxf]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [client]
---
# wish-farm: Money page (paycheques, lump sums, expenses and their end dates)

FoldKit page in the habits style, components only in components/. Shows the pay schedule with upcoming paydays and amounts, lump sums, and the expense list grouped as bills, debts and fun money, each with its cadence and, when set, the day it ends and why. Forms through @sth-life/framework Form with messages on the domain schemas. Ending an expense asks for the date (defaults to today) so a mid-month cancel is a one-tap action. Storybook stories for each state using sample data shared with the tests.

## Acceptance Criteria

Component tests through Storybook Test; the fan-in baseline raised in the same commit with the reason.


## Notes

**2026-10-23T23:47:47Z**

Look like habits (theme tokens, components), but do not copy its UX: this is a configuration and timeline app, not a tapping app.
