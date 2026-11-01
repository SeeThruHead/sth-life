---
id: sl-ffwz
status: open
deps: []
links: []
created: 2026-11-01T07:35:54Z
type: task
priority: 2
assignee: Shane Keulen
---
# A client bundle never reaches server-only code through a chain of imports

house/boundaries stops client code importing effect/sql or a repo directly, but not through a chain: Budget's client commands import features/transactions/overview.ts (the local-first read runs the Transactions service in the browser), and when Transactions.ts imported defineTopic from the framework's Outbox.ts, OutboxRepo and effect/sql came into the Storybook and browser bundles. Vite then found effect/sql mid-run and reloaded, failing every first component run. Fixed in bud-vo47 by keeping the topic in features/transactions/icons.ts. A test that walks each app's client entry's import graph (Bun.build metafile) and fails on effect/sql, @effect/sql-*, bun:* or a *Repo.ts would catch the next one.

