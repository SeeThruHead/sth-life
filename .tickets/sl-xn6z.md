---
id: sl-xn6z
status: open
deps: []
links: []
created: 2026-10-31T04:19:21Z
type: feature
priority: 2
assignee: Shane Keulen
---
# Budget answers the Budget contract itself, so Wish Farm runs off Budget instead of the YNAB connector

Shane is stopping YNAB (2026-10-31). Wish Farm already reads its plan through the Budget contract (sl-o1pk), but only the ynab connector implements it. Budget implements the same contract over the internal path from its own data (accounts, categories, months, scheduled transactions), and the suite points Wish Farm at Budget. YNAB stays optional: the copy and the connector keep working for anyone still syncing.

