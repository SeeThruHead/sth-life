---
id: bud-wbtq
status: open
deps: [bud-8uxu, bud-bh0v, bud-enz3, bud-7urv, bud-l9ct]
links: []
created: 2026-11-01T07:02:39Z
type: epic
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Reports, redone: one Analytics screen with shared filters (dates, accounts, categories, payees) and tabs for Spending Trends, Spending Breakdown, Net Worth, Income vs Expense, Income Flow and Forecast

Shane's references (2026-11-01): an Analytics screen whose tabs share one filter bar (Last 12 months, All accounts, All categories, All payees, presets); YNAB's Reflect and Toolkit reports. The reports today are judged poor; this replaces them screen by screen, each in Storybook on the Hamilton sample first.

## Design

Tabs and what each shows:
- Spending Trends: stacked bars per month by category or by group (toggle; stacked or line), a dot-and-line for the monthly total, the headline average per month and total; beside it total spending, monthly average, category and month counts, and every category with its total and a bar; below, a month table with total spending and compared to average (up/down with amount and percent).
- Spending Breakdown: donut by group (drill into categories) with labels and percentages, total and average per month, the category list with amounts; bar-chart option.
- Net Worth: as now, rebuilt on the shared filters.
- Income vs Expense: Toolkit's table: income sources and expense groups by month with Average and Total, collapse/expand all, net income and savings ratio.
- Income Flow: Toolkit's Sankey: income sources into Budget, into groups, into categories, with net gain/loss; show income, expense, subcategories, net (checkboxes). (bud-8uxu)
- Forecast: percentile bands of net worth over the coming years (10/25/50/75/90). (bud-bh0v)
Every amount through the money formatter so Demo mode masks it; keyboard: tabs on 1-6, filters reachable without the mouse.


## Notes

**2026-11-01T07:02:42Z**

Also Age of Money (YNAB Reflect): current age in days as the headline, an area chart over 6 months / 1 year / 2 years, and a short explanation. Age of money = average days between a dollar arriving and being spent (YNAB: the last 10 cash outflows, each matched first-in first-out against inflows).

**2026-11-01T07:02:46Z**

Spending Breakdown should match YNAB Reflect's: month stepper (< Oct 2026 >), category and account filters, Export; total spending headline; donut with Categories/Groups toggle, the biggest slices labelled with amount and percent and the small ones folded into 'Everything Else'; below the donut: average monthly spending, average daily spending, most frequent category (with its transaction count) and largest outflow; on the right every category with a coloured bar, its percent and total, largest first.
