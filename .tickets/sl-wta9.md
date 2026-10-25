---
id: sl-wta9
status: closed
deps: []
links: []
created: 2026-10-25T21:49:43Z
type: bug
priority: 2
assignee: Shane Keulen
---
# kernel Day decodes only real calendar dates, not just the YYYY-MM-DD pattern

Day checks only the pattern, so 2026-10-32 decodes. budget added its own TransactionDate (realDay) for typed-in dates. Put the real-date check in kernel Day so every app gets it, then drop budget's copy.

