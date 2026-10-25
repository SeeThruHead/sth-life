---
id: bud-kk4v
status: open
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Monthly budget screen: groups, assigned, activity, available, progress, overspending, period panel

The YNAB screen, denser and clearer. Category groups (collapsible, with totals) and lines with assigned (editable inline), activity and available. Each line has a progress bar with its state in words: '41% used, $45 of $110', 'Funded', 'Over by $41.00' in red, and a 'carries deficit' tag when overspending rolls into next month. A header strip for the month: assigned, spent, available, overspent (and how many lines). A side panel for the period: breakdown (carried over, assigned, activity, available), what is scheduled next and its outflows, assigned vs spent over recent months, and spending pace. Month switcher with 'day 18 of 31, 13 days left'. 'Spending outside your lines' shows what landed in categories with nothing assigned.

## Design

Reference: a dark budgeting app Shane screenshotted on 2026-10-25 (monthly budget with progress bars and a period overview panel). All the budget math stays in pure modules with property tests (bud-p2xq).


## Notes

**2026-10-25T05:06:59Z**

YNAB parity (Shane's YNAB Plan screen, 2026-10-25), on top of the denser look: Ready to Assign with an Assign button at the top; filters All, Underfunded, Overfunded, Money available, Snoozed; filter categories by name; undo, redo and recent moves; each line's target in words ('$1,282.53 more needed by the 31st', '$1,000 needed eventually', 'Fully spent') with a snoozed state. Side panel: month summary (left over from last month, assigned this month, activity, available); Cost to Be Me (this month's targets against expected income, and what next month's targets could rise to); auto-assign (underfunded, assigned last month, spent last month, average assigned, average spent, reduce overfunding, reset available, reset assigned); assigned in future months.
