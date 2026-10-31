---
id: bud-4dke
status: closed
deps: [bud-ar64, bud-2gqz]
links: []
created: 2026-10-31T00:17:27Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-27dj
---
# Add a scheduled transaction and enter it when due

Write the Playwright scenario first (playwright-bdd feature in apps/budget/e2e, desktop and iphone projects, Budget running by itself) and watch it fail; then connect the FoldKit screen to the person's LiveStore store (actions run on the phone and sync to the server, the Habits pattern) and add any missing event, step, handler or MCP tool. Every change is a versioned LiveStore event. Storybook story with a play test for any new or changed screen state; sheets read before commit.

## Acceptance Criteria

Scenario: A schedule with a repeat shows upcoming at the top of the register and can be entered, creating the transaction and moving to its next date. The scenario passes on desktop and iphone in bun run moon run budget:e2e; budget:check passes with 100% coverage in every suite; screenshots of each state the action touches are read and saved under ~/tmp/ralph/<epic>/<ticket>/.


## Notes

**2026-10-31T02:30:22Z**

Proof. (1) budget:check green, 100% in every suite. New actions ScheduleTransaction, ListScheduled and EnterScheduled (RPC and MCP). Transactions.schedule saves the schedule and enters at once any dates from its start through today (v1.ScheduleSaved + v1.ScheduledEntered, approval pending, as YNAB does); Transactions.enterNext records the next occurrence dated today (or its own date if passed), approved; upcomingOf gives each schedule's next date, soonest first. Handler tests: monthly rent from Oct 1 enters Oct 1 at once and waits for Nov 1; Enter now records it dated today and moves on to Dec 1; refused on a tracking account with a budget placement; a finished or unknown schedule can't be entered. Traces pinned for both. Pure tests: repeat choices and their text, upcoming order, entered date. Stories: 'Scheduled transactions' (desktop) and '... on the phone'. (2) e2e 42 passed on desktop and iphone, including 'A monthly schedule waits at the top of the register and is entered when I say': scheduled from tomorrow it shows in Scheduled, the balance stays $1,000.00, v1.ScheduleSaved stored; Enter records it (-$200.00), it moves a month on (clamped to the month's end, Oct 31 -> Nov 30), v1.ScheduledEntered stored, and survives a reload. (3) Screenshots read: ~/tmp/ralph/bud-27dj/bud-4dke/{desktop,phone}-{1-repeat,2-scheduled,3-entered}.png. Fixed from them: the phone editor's action row ran off the left edge with the second picker (now pickers and buttons wrap as two groups) and the italic payee was clipped (italics dropped). Reviews: effect-review scan had one false positive (the word 'as' in prose); judgement and clarity passes renamed the validation entry and moved the 'Doesn't repeat' label into the choices. Follow-up ticketed: entering schedules automatically on their date.
