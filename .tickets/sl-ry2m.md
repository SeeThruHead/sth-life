---
id: sl-ry2m
status: closed
deps: []
links: []
created: 2026-10-24T12:46:12Z
type: epic
priority: 1
assignee: Shane Keulen
---
# Suite runner: one process runs every app, platform-provided I/O, event bus

Design in docs/architecture.md (decided 2026-10-24 with Shane).


## Notes

**2026-10-25T16:32:51Z**

Verified 2026-10-25: packages/platform has the runner (Runner.ts, each app on its own port with prefixed settings, restart on failure), platform I/O (Files.ts limits an app to its folder), the bus log (BusLog.ts) and migrations; apps/suite runs habits and wish-farm in production as one container (stack life).
