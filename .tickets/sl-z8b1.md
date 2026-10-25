---
id: sl-z8b1
status: closed
deps: []
links: []
created: 2026-10-25T21:13:10Z
type: bug
priority: 1
assignee: Shane Keulen
parent: sl-g1fu
---
# A server restart or deploy is invisible in the open app

Shane: the app flashes when the server updates. life-qa reproduced it (~/tmp/investigations/server-restart-flash/findings.md): a restart on the same build shows nothing, but after a deploy that changes the build, coming back to the tab ran AppVersion.reloadIfStale and reloaded. The page went to a blank pink frame (no html background before the CSS loads), then the boot splash, then the page again, 0.3-0.9 s in total. Fix in the framework client: AppVersion.check only remembers that a newer build is served; takeUpdate reloads into it when the page is hidden (the apps' FlushAndUpdate command, after telemetry is flushed). Each index.html sets the cream background inline. Found while building the e2e: sync had no timeouts, so a push or live pull on a connection that stays open and never answers hung for good. 15 s of silence now counts as offline and is retried. The server stopped with Bun's 20 s graceful default while live streams were open, which outlasted Docker's 10 s stop. The platform now uses a 1 s grace. habits e2e: the stack runs the app as a child process and can restart it (SIGTERM, like docker stop) or deploy a renamed entry mid-session; server-restart.feature checks that the page never reloads or leaves Today, that a tap after a restart reaches the server, and that a new build is taken when the page is put away. 6/6 pass on desktop and iPhone.

