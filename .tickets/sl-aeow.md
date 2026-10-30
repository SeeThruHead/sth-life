---
id: sl-aeow
status: closed
deps: []
links: []
created: 2026-10-30T02:13:14Z
type: feature
priority: 2
assignee: Shane Keulen
---
# Wish Farm manages wishes without projecting income: cash-only mode, with projection when income is known or averaged

Wish Farm's job is managing wishes, and it can do that without forecasting the future (the YNAB way: only money in hand gets a job). Today every plan assumes pay on known days at known amounts, from YNAB scheduled inflows or the incomes entered in Wish Farm, which fails for variable or daily income (a bartender's tips).

Both modes belong in Wish Farm:
- Cash only: no forecast income. Wishes get only what is in hand (Ready to Assign) beyond what upcoming bills need. Never over-promises. The default when there is no known income.
- Projection: when income is known (YNAB scheduled inflows, or incomes entered by hand) or an average is given, the timeline projects paydays as it does now. An average income option: the person types a weekly or monthly average, or Wish Farm suggests a low one from recent YNAB inflows.

Design with Shane before building: how the timeline and Plan page read with no paydays, how bills ahead are reserved without income, and how a person switches modes.


## Notes

**2026-10-30T02:15:01Z**

Shane's shape for it: with no known income, the Plan page still shows the order wishes fill in (and that bills come first), with no dates, and each new deposit says where it goes: bills or which wishes. Given an average income, it adds approximate dates. Wish Farm's core value is the order things get funded in; dates are extra when income is known.

**2026-10-30T02:27:41Z**

Built: with no income in the horizon the forecast covers only the next month (bills due then are held back, the rest of cash goes to wishes) and the Plan page lists 'Next in line' with what each wish still needs. Incomes can be weekly and marked as an average (estimate); their paydays read 'Name (average)' and Setup rows read 'About $X'. YNAB weekly inflows become weekly income. A manual edit keeps a linked income's nextPay.
