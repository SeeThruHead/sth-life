---
id: sl-fn6y
status: open
deps: []
links: []
created: 2026-10-24T14:44:51Z
type: epic
priority: 1
assignee: Shane Keulen
---
# Framework: apps hold only domain code; the framework is the adapter from domains to the platform

Plan reviewed with Shane 2026-10-24 (~/tmp/investigations/sl-framework/framework-plan.html). Building blocks and machinery, not a base app: no shared shell, settings or preference set. The app is calls to framework modules. Drift is fought by the framework being the only way: apps can't write their own replacement for what it does (lint/architecture checks); if they need to, the framework is reworked.

