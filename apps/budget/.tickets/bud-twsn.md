---
id: bud-twsn
status: in_progress
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-tsu6
---
# Report: spending by category

Used. Donut by category group (click a group to see its categories), with total spending for the period, average per month, and the list with amounts and percentages. Option to show it as a bar chart.


## Notes

**2026-10-25T18:41:07Z**

2026-10-25: calculation in domains/transactions/Spending.ts (each group's share of all spending, each category's share of its group, largest first, monthly average, from the income vs expense report so refunds reduce spending). Donut geometry in client/lib/donut.ts (unit tested against hand-computed paths; a 100% slice is drawn as two halves). Component components/reports/SpendingReport.ts: total and per month, donut or bars, the list with amounts and percentages; a group drills into its categories with a way back. Page module pages/spending. Stories: Reports / Spending by category (desk and phone).

**2026-10-25T18:46:45Z**

life-qa on dd87c76, fixed: S1 a group's Per month is its own total over the months (averageOver in Spending.ts); S2 rows that can't be opened no longer highlight on hover; S3 Bars puts each bar on its own row under the name instead of a separate chart; S4 Donut and Bars are toggle buttons with aria-pressed; the donut is centred when it wraps on a phone.
