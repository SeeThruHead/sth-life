---
id: bud-jnxd
status: in_progress
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: feature
priority: 3
assignee: Shane Keulen
parent: bud-tsu6
---
# Report: balance over time per account

Rarely used. One line per account (step graph option), group accounts, trend line, include scheduled transactions.


## Notes

**2026-10-25T18:48:59Z**

2026-10-25: calculation in domains/transactions/Balances.ts (each account's balance at each month end from the account balance rollup, carrying until it changes; combining accounts; a least-squares trend). Line geometry in client/lib/lineChart.ts (one scale including zero; straight or steps). Component components/reports/BalanceReport.ts: account toggles, Combine, Steps and Trend, the chart, and a legend with latest balances. Page module pages/balances. Stories: Reports / Balance over time (desk and phone). Not yet: including scheduled transactions as a projection, which needs schedules wired to real data.

**2026-10-25T19:14:20Z**

life-qa Q1 on f22a196 (my regression in the review fixes): the account lines had moved off the house palette to generated hues. Restored: the palette repeats as needed and is paired with the accounts by zipWith, so each account carries its colour with no lookup fallback; a logic test checks the colours.

**2026-10-25T19:24:58Z**

life-architect review of 6a7d48e: one palette in components/reports/palette.ts (the 8-colour house palette, plus the Combined and Trend line colours) with coloured(items), which pairs items with colours by zipWith; SpendingReport and the balance page both use it, so an account has the same colour in every report and pages hold no colour values. Also life-qa's balance notes B1 and B4: the legend no longer has list indentation, and on toggles are filled (swatches outlined so they stay visible). B2 (reading a past month's balances) and B3 (a header row) are left as a follow-up.
