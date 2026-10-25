---
id: sl-wzs3
status: open
deps: []
links: []
created: 2026-10-25T16:08:15Z
type: bug
priority: 2
assignee: Shane Keulen
---
# CI never checks bank-feed, and the nightly fires at 11 PM Toronto instead of 3 AM (its cron is in UTC)

bank-feed is outside the suite and has no workflow of its own, and the nightly matrix leaves it out, so nothing on the runner checks it. nightly.yml's cron '0 3 * * *' is UTC, which is 23:00 in Toronto, while people are still pushing. Fix: a check-only bank-feed workflow scoped to bank-feed and what it consumes, bank-feed added to the nightly matrix, and the cron moved to 07:00 UTC.

