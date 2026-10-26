---
id: hab-c6ii
status: open
deps: []
links: []
created: 2026-10-26T15:45:18Z
type: task
priority: 2
assignee: Shane Keulen
parent: hab-my7h
---
# Backups carry habit deferrals

hab-8gel added tracking_deferrals. The backup format (features/backup/format.ts) has no deferrals, so a restore loses them and a deferred day reads as missed. Add HabitsBackupV3 with deferrals and restore them through Tracking.

