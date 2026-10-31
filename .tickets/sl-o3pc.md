---
id: sl-o3pc
status: closed
deps: []
links: []
created: 2026-10-31T22:00:52Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Flaky tests: a retried e2e sign-up reuses its username, sign-up waits less than the first sync may take, and a Habits plan property test times out under coverage on CI

Shane (2026-10-31): make sure flaky tests aren't breaking. Habits 'A habit needs a category' failed on iPhone twice (runs 1064, 1215); its retry signs up with the same username, which is already taken, so a retry can never pass. The sign-up steps waited 10 s for the app while the first sync may block up to 10 s. Habits 'whatever is put off, every session stays in its week' flaked 5 times in 30 days by timing out (17 to 58 s on CI with coverage, 1.7 s locally without).

