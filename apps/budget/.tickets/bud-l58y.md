---
id: bud-l58y
status: in_progress
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-tsu6
---
# Report: net worth over time

Used a lot. Monthly bars of assets and debts with a net worth line; a header with debts, assets, debt ratio, net worth and change for the selected month; Flip debt to show debts below the axis.


## Notes

**2026-10-25T18:32:08Z**

2026-10-25: calculation in domains/transactions/NetWorth.ts (each account's latest balance per month from the account balance rollup; assets, debts, net worth, change since the month before, debt ratio). Chart geometry in client/lib/barChart.ts (unit tested: assets and debts side by side, or debts below the axis when flipped; a net worth line that can dip below zero). Component components/reports/NetWorthReport.ts: header for the selected month (net worth, change, assets, debts, debt ratio), Flip debt, the SVG chart and month buttons (three-letter labels, full month as the accessible name). Page module pages/networth. Stories: Reports / Net worth over time (desk and phone) on generated balances.

**2026-10-25T18:41:07Z**

life-qa PASS on 30f4222; its suggestions done: the first month and each January show the year under the month, and the chart is a fixed 240px tall and stretches to the width (lines keep their thickness), so a phone gets a full-size chart.
