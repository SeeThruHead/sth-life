---
id: hab-y024
status: closed
deps: []
links: []
created: 2026-10-24T00:45:54Z
type: task
priority: 1
assignee: Shane Keulen
parent: hab-my7h
tags: [shell]
---
# Port the easy shell improvements from wish-farm: trace tests, 204 sign-in answers, Pocket ID read once

From the sl-2jbn drift audit. (1) Trace tests: record spans with @sth-life/framework/Traces.ts and assert the span tree of every account flow, the Pocket ID routes, Sync.Push's events attribute, and that the HTTP server traces API calls and not health checks. (2) AccountRoutes answer sign-in, sign-up and log-out with an empty 204 instead of the unread { ok: true }; log-out uses Option.match. (3) AuthPage takes pocketId as a prop; main.ts reads VITE_POCKET_ID once into the model.

## Acceptance Criteria

habits check passes at 100%; each new trace assertion fails when its span is renamed; e2e sign-in still works.

