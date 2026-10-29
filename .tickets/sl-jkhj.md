---
id: sl-jkhj
status: open
deps: []
links: []
created: 2026-10-28T23:48:28Z
type: bug
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# A handler defect behind Internal.serve makes later calls on the same server answer with that defect

Seen in apps/rewards Definition.test.ts: a fake BudgetApi server (HttpRouter.toWebHandler over Internal.serve) whose Connection handler dies; every later call through the same client then failed with the same defect ('the connector broke'). Check whether this is RpcServer http protocol behaviour, the test's web handler, or the RpcClient, and whether a real unit is affected (one bug in a connector handler would make it refuse every call until restart). Rewards' Peers now treats a peer defect as an outage, so the flow retries rather than dying.

