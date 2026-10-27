---
id: sl-ixf9
status: closed
deps: []
links: []
created: 2026-10-27T19:22:43Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# Fun money links to a YNAB category (Discretionary) and keeping YNAB in step sets its target

Fun money is a hand-entered expense with no budgetId. Let a fun expense link to a YNAB category; keeping YNAB in step sets that category's monthly target to the fun amount. The category is where money owed back to fun money is repaid (see the #wf ticket).


## Notes

**2026-10-27T19:38:34Z**

An expense carries an optional categoryId (the budget category its money is assigned to). Keeping YNAB in step sets that category's target to what the linked expenses come to this month (all due dates in the month, summed per category); nothing due clears it; unlinking leaves the target alone. Refreshes skip a linked category's own target in 'Other budget targets', so fun money isn't counted twice. GetBudgetCategories lists the budget's spending categories (not Wish groups, not internal, not hidden), fetched in the prepare step outside the transaction. Setup's expense editor loads them when YNAB is connected and the expense is hand-entered, and offers 'Spent from in YNAB'. Select moved from Budget into the framework (second caller). features/budget reaches the expense logic through Plan.ts (assignedCategories, assignedThisMonth), like endedSchedules, so Expense.ts keeps its fan-in.
