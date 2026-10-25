---
id: sl-v6yi
status: closed
deps: []
links: []
created: 2026-10-25T19:39:20Z
type: task
priority: 1
assignee: Shane Keulen
---
# The runner deploys first: check-only apps skip what local CI already checked, and ticket or doc commits start no runs

On 2026-10-25 prod didn't deploy from b78499f until the evening. Suite runs 481, 488, 493 and 499 were cancelled by later pushes, and every budget push put a 5-10 minute budget check ahead of suite on the one runner. Fix: a running run is never cancelled; a newer push replaces only a waiting run (sl-wwii). Path filters drop .tickets and Markdown, and budget's drops packages/ynab, which it doesn't use. scripts/ci/local <app> for an app without an image records its passed check as generic package check-<app>/<sha> (record-check); budget.yml and bank-feed.yml look it up first (check-exists) and skip Dagger when it's there. Verified record and lookup against the registry with a throwaway package (201, then 409 treated as recorded, then 200 lookup, 404 for an unknown sha).

