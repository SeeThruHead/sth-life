---
id: bud-aiwn
status: closed
deps: []
links: []
created: 2026-10-31T02:30:22Z
type: feature
priority: 1
assignee: Shane Keulen
parent: bud-27dj
---
# Enter each budget's scheduled transactions at midnight on their date

Shane's direction (2026-10-31): Budget must work without YNAB. Scheduled transactions belong to a budget, not to a person: every night, for every budget, read its schedules and enter what is due, at midnight in that budget's time zone. A schedule can't start today or earlier (it must be in the future), so it never matters exactly when the job runs; at midnight is enough. Use Effect's Schedule (cron), like the hourly YNAB sync. If a budget is still syncing from YNAB, overlap is fine.

- A schedule's start must be after today (domain error ScheduleNotInFuture, message "A schedule starts after today"); the editor shows it on the date field; the enter-at-save path for past dates goes away.
- Transactions.enterDue(budget, today) enters every occurrence due through today, dated on its own date, idempotent per schedule and date.
- A job finds every budget on the server (from the stored budgets, not from a list of people) and runs enterDue with today taken at midnight in that budget's time zone. Budgets are never shared, so a budget's time zone is its owner's.
- Proof: e2e for the future-only rule; server tests with a controlled clock for the nightly entering (a scenario can't wait a day).

## Acceptance Criteria

Scenario: a schedule for today is refused with "A schedule starts after today"; one for tomorrow waits and is entered after midnight in the budget's time zone (server test with a controlled clock). budget:check passes with 100% coverage in every suite; screenshots of each state read and saved under ~/tmp/ralph/<epic>/<ticket>/.

## Notes

**2026-10-31T04:10:19Z**

Question for Shane (answered below): server job versus entering when a device opens Budget, and whether to show an approve control.

**2026-10-31T05:00:00Z**

Answered: nightly per budget, at midnight in the budget's time zone, using Effect's schedules; schedules must start after today. No list of people: the job works over budgets. Partly built and uncommitted: ScheduleNotInFuture and startsInFuture in Schedule.ts, Transactions.enterDue, ScheduleTransaction refusing a start of today or earlier; Schedule.test.ts still refers to the removed entriesDue and needs rewriting for enterDue.

**2026-10-31T04:32:22Z**

Proof. (1) framework:check and budget:check green, 100% in every suite. Framework: EventLog.storesWith(eventName) lists the stores holding an event, so the job finds every budget as the stores that recorded v1.BudgetCreated (no list of people). Budget: features/transactions/entering.ts runs enterEveryBudget on Effect's Schedule.cron (BUDGET_ENTER_DUE, default '0 * * * *'), and for each budget takes today at midnight in the budget's time zone (its owner's, since budgets aren't shared) and calls Transactions.enterDue, which enters every occurrence due through today, dated on its own date, unapproved, once per schedule and date. A schedule must start after today: ScheduleNotInFuture in the domain, refused by ScheduleTransaction, shown by the editor as 'A schedule starts after today' under the fields. Server tests with a controlled clock (America/Toronto): a schedule for 2026-10-25 is not entered at 23:59 on the 24th, is entered at 00:00 on the 25th, a second run adds nothing, Enter now still works; a budget whose owner can't be read is skipped and the run finishes; a start of today is refused. (2) e2e 64 passed on desktop and iphone, including 'A schedule can't start today' and the existing schedule scenario. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-aiwn/{desktop,phone}-1-today-refused.png.
