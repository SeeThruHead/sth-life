---
id: sl-wg53
status: closed
deps: [sl-rlxf]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [client]
---
# wish-farm: Timeline page (month strip, funded days, cash on hand, expense ends)

The ledger drawn as months: each month shows paydays and lump sums, the wishes funded that month on their day, and the day each expense stops. A cash-on-hand line across the horizon with the cash floor marked. Tapping a day shows that day's ledger. Uses the habits chart components where they fit.

## Acceptance Criteria

Stories for an empty plan, the current plan, a plan with a missed deadline; component tests; readable on an iPhone width.


## Notes

**2026-10-23T23:47:47Z**

Look like habits (theme tokens, components), but do not copy its UX: this is a configuration and timeline app, not a tapping app.

**2026-10-23T23:49:40Z**

Shane: no tables. The timeline is dots on a line (a vertical timeline component: a dot per event, a line between, the funded wishes and the ended expenses as the dots, paydays and lump sums as smaller marks), with the cash line beside it.
