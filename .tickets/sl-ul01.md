---
id: sl-ul01
status: open
deps: []
links: []
created: 2026-10-24T01:28:57Z
type: task
priority: 3
assignee: Shane Keulen
parent: sl-xntr
tags: [tests]
---
# wish-farm: the first story in a component test file sometimes times out when the suite runs right after the server tests

Seen once during bun run check: 'Text field states' and 'Controls' (the first story of their files) failed; the same suite alone passed 15/15. Probably the browser warming up while the machine is busy. Find the timeout (vitest browser connect or the a11y check) and make the first story robust, or start the browser before the stories.

