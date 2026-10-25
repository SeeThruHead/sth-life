---
id: sl-x9m6
status: closed
deps: []
links: []
created: 2026-10-25T19:02:49Z
type: bug
priority: 2
assignee: Shane Keulen
---
# house(shared-logic) flags declarations that only share their shape (two unions of tagged structs, pairs of Schema.Literals and their types) as logic copied between client and server

Seen in budget on 2026-10-25 (7 warnings, none real). Identifiers normalise to one placeholder, so any two schema declarations match. A copied stretch is now reported only if it contains logic (comparisons, arithmetic, &&/||, ?, !, return, if).

