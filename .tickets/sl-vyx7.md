---
id: sl-vyx7
status: in_progress
deps: [sl-vjen]
links: []
created: 2026-10-30T04:18:41Z
type: feature
priority: 2
assignee: Shane Keulen
---
# CI metrics from sth-life: Dagger exports moon, vitest and Playwright reports with the exit status; scripts/ci/report sends task, test_failure, flake and quarantined events to the homelab ingest; vitest retries in CI; quarantine list; doc

Spec: ~/tmp/investigations/ci-metrics/sth-life-brief.md and sth-life-live.md (homelab). Quarantine rule: 3+ flakes in 14 days; un-quarantine after 10 uncached passing runs.

