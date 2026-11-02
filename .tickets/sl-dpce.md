---
id: sl-dpce
status: in_progress
deps: []
links: []
created: 2026-11-02T03:23:55Z
type: bug
priority: 2
assignee: Shane Keulen
---
# CI times out when a kernel or framework change reruns every app's suites at once: moon runs all tasks in parallel and each vitest starts its own workers, so the runner is oversubscribed (habits-contract spent 55s importing, pure property tests hit 20s). Limit moon's concurrency or vitest's workers in the Dagger check so a cache-wide change still passes in one run

