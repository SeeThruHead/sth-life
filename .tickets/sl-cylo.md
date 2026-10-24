---
id: sl-cylo
status: open
deps: [sl-rlxf]
links: []
created: 2026-10-23T23:49:40Z
type: task
priority: 3
assignee: Shane Keulen
parent: sl-xntr
tags: [server, client]
---
# wish-farm: push notifications on milestone days (time to pay off the loan)

Web Push like habits: the notifications domain and the outbox worker copied from habits (same framework pieces), a daily fiber that compares today's ledger with the plan and sends one notification per milestone: a wish funded today (pay off the loan now, buy the Tablet), an expense ending, a deadline at risk. Settings page toggle, iPhone Home Screen only as in habits.

## Acceptance Criteria

A test with TestClock shows exactly one notification on the funded day and none the day after; e2e checks the outbox row and the send attempt.

