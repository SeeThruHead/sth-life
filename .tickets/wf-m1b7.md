---
id: wf-m1b7
status: closed
deps: []
links: []
created: 2026-10-30T02:09:05Z
type: bug
priority: 2
assignee: Shane Keulen
---
# Wish Farm counts a payday entered early in YNAB twice: linked incomes should start from YNAB's next scheduled date


## Notes

**2026-10-30T02:11:29Z**

Cash on hand is YNAB's Ready to Assign, so a payday entered early (Enter Now) was counted in cash and again on its scheduled day. A linked income now stores YNAB's date_next as nextPay and incomeDays skips paydays nominally before it.
