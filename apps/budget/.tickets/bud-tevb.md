---
id: bud-tevb
status: in_progress
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-tsu6
---
# Report: income vs expense table

Used a lot. Months as columns plus average and total. Income by source, then expenses by group (collapsible, Expand all / Collapse all) with group totals, then net income (red when negative) and savings ratio per month.


## Notes

**2026-10-25T18:20:48Z**

2026-10-25: calculation in domains/transactions/IncomeExpense.ts (income by source from Ready to Assign inflows, expenses by group and category from category activity with refunds reducing them, average and total columns, net income, savings ratio; empty months and months without income handled). Component components/reports/IncomeExpenseTable.ts with collapsible groups, Expand all / Collapse all, net income red when negative, a sticky category column and horizontal scroll on a phone. Page module pages/reports (collapsed groups, formatting). Stories on generated sample data: Reports / Income vs expense (desk and phone). Wiring to real rollups waits for framework steps 3 and 4.

**2026-10-25T18:32:08Z**

life-qa PASS on c0fdedb. Its notes, done: section labels (Income, Expenses) now sit in the sticky first column so they stay in view when the months scroll sideways on a phone (the phone story scrolls 500px and checks); Average and Total show the period's savings ratio (net over income for the whole range); the story's collapse waits allow 5 s under load; the report has padding.
