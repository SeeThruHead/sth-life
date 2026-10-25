---
id: bud-tsu6
status: open
deps: []
links: []
created: 2026-10-25T05:06:46Z
type: epic
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Reports: the Toolkit-for-YNAB reports Shane uses, built into budget

Shane uses Toolkit for YNAB's reports. The ones he uses a lot come first; the rest follow. Every report filters by categories, accounts and a month range, and drills down from a group to its categories. No real budget data goes into fixtures or docs.


## Notes

**2026-10-25T19:08:09Z**

life-architect review of 2c2255a..a5add8a, fixed: report keys are the id brands (CategoryId, CategoryGroupId, PayeeId, AccountId) and names a type parameter the caller fills with the name brands (CategoryName, GroupName, Payee, AccountName), since domains/transactions may not import configuration; shares are kernel Share (0..1), savings and debt ratios kernel Ratio; Spending gives each group its own amount and perMonth, so the page no longer sums; the selected month, first and last month, and drawn paths use Array.get/head/last and zipWith instead of slice plus join. Column sums use zipWith too, so no unreachable fallbacks remain (100% functions).
