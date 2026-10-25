---
id: sl-mvgy
status: open
deps: []
links: []
created: 2026-10-25T02:17:20Z
type: bug
priority: 2
assignee: Shane Keulen
---
# habits push is not idempotent: a retried outbox job after the push service accepted it shows the reminder twice; give each push a stable key (reminder slot and day) as the notification tag and the Web Push Topic header

