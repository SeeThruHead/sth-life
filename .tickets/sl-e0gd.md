---
id: sl-e0gd
status: open
deps: []
links: []
created: 2026-10-25T16:08:15Z
type: task
priority: 2
assignee: Shane Keulen
---
# budget-legacy runs a check on the runner for every framework change, though it is only a reference

budget-legacy.yml fires on packages/** and more, so every framework change costs the runner a budget-legacy check (about 4 minutes and the disk writes that go with it). budget-legacy depends only on kernel and lint and is no longer edited. Drop the push workflow and keep it in the nightly matrix, so a kernel or lint change that breaks it still shows up within a day.

