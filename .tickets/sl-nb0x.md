---
id: sl-nb0x
status: closed
deps: [sl-crb3]
links: []
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [domain]
---
# wish-farm: income domain (pay schedule, paycheques, lump sums)

Concept modules and LiveStore events/tables for money coming in. PaySchedule: cadence (semi-monthly on the 15th and last day, biweekly from a date, monthly on a day) and the net amount per cheque, with dated amount changes (a raise from 2026-10-16, CPP/EI maxing out from cheque N). LumpSum: name, amount, date (a refund, a bonus). Pure function paydays(schedule, range) listing each pay date and its net amount. Money is integer cents (milliunits like budget if that is what budget uses; decide once and record it). Events v1.PayScheduleSet, v1.PayAmountChanged, v1.LumpSumAdded, v1.LumpSumRemoved.

## Acceptance Criteria

100% covered pure tests; property test: the sum of paydays over a year equals 24 (or 26) cheques; a dated amount change applies from its date onward only.


## Notes

**2026-10-23T23:47:47Z**

Pay date rule from Shane: the cheque lands the business day before the nominal pay date (the 15th pays on the 14th); when the nominal date falls on a weekend or holiday, the closest business day before it. Make the landing rule part of PaySchedule (nominal day plus a 'lands' rule) so paydays() returns real landing dates; Canadian statutory holidays as data.

**2026-10-23T23:47:47Z**

Both income and expenses change through dated events (v1.PayAmountChanged, v1.ExpenseChanged): the amount from a date, earlier dates untouched.
