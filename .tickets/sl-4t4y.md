---
id: sl-4t4y
status: closed
deps: []
links: []
created: 2026-10-24T13:18:29Z
type: task
priority: 1
assignee: Shane Keulen
---
# Guard: a new migration id must be newer than every existing one and unique per app (Effect's migrator skips ids at or below the latest applied)

Found while adding the bus tables: 2026102401_framework_bus collided with wish-farm's 2026102401_identity_users and would have been skipped in production. Add a test over each app's merged migrations (platform adds busMigrations).

