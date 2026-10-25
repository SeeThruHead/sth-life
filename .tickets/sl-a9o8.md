---
id: sl-a9o8
status: closed
deps: []
links: []
created: 2026-10-24T04:27:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# wish-farm: income is a list like expenses (pay is not special)

Replace the single pay schedule plus lump sums with a list of income: name, amount, cadence (twice a month, every two weeks, monthly, yearly, once) and landing (on the day or the business day before). Pay, Gig, tax refund and bonuses are all entries; a windfall is income that comes once. Added with + in the app or filled by the budget sync from scheduled inflows. New actions AddIncome/ChangeIncome/RemoveIncome over RPC and MCP; SetPaySchedule, AddLumpSum and RemoveLumpSum stay (contracts only grow) and write into the list. Old events (v1.PayScheduleSet, v1.LumpSumAdded/Removed) keep their meaning and materialize as income entries; new events v1.IncomeSaved/v1.IncomeRemoved. Timeline: income is due on its cadence days, like expenses.


## Notes

**2026-10-25T16:11:13Z**

Verified 2026-10-25: done in d22f394 (income list, v1.IncomeSaved/Removed, RPC and MCP; older pay schedule and lump sum events still read as income). Closing.
