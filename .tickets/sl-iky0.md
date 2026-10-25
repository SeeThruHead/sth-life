---
id: sl-iky0
status: closed
deps: []
links: []
created: 2026-10-25T16:39:17Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A signed-out page load posts its traces and gets a 401, which logs a console error on every visit before sign-in (habits, wish-farm, budget)

Found by life-qa in the suite smoke (~/tmp/investigations/bud-0u8l/bugs.md). The trace relay sits behind the session middleware, which answers 401. Keep the relay signed-in only (an open relay lets anyone fill the collector), but answer a signed-out post with 204 and forward nothing.

