---
id: sl-hj45
status: closed
deps: [sl-gxg4]
links: []
created: 2026-10-24T15:45:46Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-uiog
---
# Collapse each app's migrations into one setup migration (framework provides its own for sign-in, sessions, tokens, outbox, events, bus): habits via backup, export, reset, import and a check that history matches; wish-farm wiped and started fresh


## Notes

**2026-10-24T17:01:23Z**

2026-10-24 cutover done: habits restored from export (identical re-export), identity/notifications tables copied; wish-farm identity + YNAB connection copied, plan rebuilt from YNAB plus saved manual incomes, expenses, debt balances and wishes (matches). Old DBs at docker-apps/<app>/data-pre-v1-20261024 and ~/tmp/investigations/sl-gxg4/host-backup.
