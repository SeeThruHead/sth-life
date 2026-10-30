---
id: hab-go5m
status: closed
deps: []
links: []
created: 2026-10-30T12:10:16Z
type: bug
priority: 2
assignee: Shane Keulen
---
# The server-restart e2e survives a slow restart

The nightly failed 'The page stays as it is through a restart and syncs afterwards' on iphone: the restart took over 10 seconds on the busy box, Bun's default idle timeout on the e2e stack's control server cut the POST /restart ('socket connection was closed unexpectedly'), and the retry timed out with the app still down. The control server now waits up to 120 s, a child that won't stop is killed after 5 s, and a start that fails (port not free yet) is retried.

