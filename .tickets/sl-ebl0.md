---
id: sl-ebl0
status: open
deps: [sl-750h]
links: []
created: 2026-10-31T16:02:12Z
type: feature
priority: 1
assignee: Shane Keulen
parent: sl-iwfd
---
# Sandbox suite: time travel on, its own data, YNAB read-only

bun run sandbox in apps/suite: builds the clients and runs budget, wish farm, ynab and rewards with TIME_TRAVEL=true and a data folder outside the repo (~/.local/share/sth-life/sandbox), throwaway vault keys, password sign-in. The ynab connector in read-only mode (YNAB_READ_ONLY=true) sends every read to the real YNAB and answers every write as the fixtures do, so nothing reaches Shane's YNAB. bun run sandbox:reset wipes it to start again.

## Acceptance Criteria

Connector test: in read-only mode a GET reaches the real client and a POST/PUT/DELETE never does. The sandbox starts, travel moves budget and wish farm together, read with screenshots.

