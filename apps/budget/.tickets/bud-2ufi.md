---
id: bud-2ufi
status: in_progress
deps: []
links: []
created: 2026-11-02T07:35:50Z
type: bug
priority: 0
assignee: Shane Keulen
---
# Scheduled transactions are entered twice in the budget the YNAB copy writes into

The hourly job enters due schedules in every budget, including the YNAB copy's; YNAB enters them too and the sync brings them in, so rent landed twice on 2 Nov. Skip the copy's budget; YNAB owns its schedules.

