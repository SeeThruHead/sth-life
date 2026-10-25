---
id: bud-tod1
status: closed
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Framework: event log, sync protocol, LiveStore backend, server stores, one store per budget with membership checks


## Notes

**2026-10-25T16:31:44Z**

Closed 2026-10-25: packages/framework already provides the event log, sync protocol, LiveStore backend and server stores (EventLog, SyncBackend, ServerStores). Shane decided no budget sharing, so the membership check is the owner check the framework does. The store id per budget belongs to bud-5n1v.
