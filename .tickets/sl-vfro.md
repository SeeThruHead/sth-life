---
id: sl-vfro
status: closed
deps: []
links: []
created: 2026-10-25T00:20:04Z
type: bug
priority: 3
assignee: Shane Keulen
---
# platform Runner.test 'runs every app on its own port, each reading only its own prefixed variables' failed once under a parallel moon run (expected '' to be 'hello'), passed 3 times alone: likely a timing race when the machine is loaded


## Notes

**2026-10-25T16:11:02Z**

Cause: freePort releases the port before the runner binds it, so under parallel suites another process's server can take it and answer /greeting with an empty 404; fetchWhenUp accepted any status. Fixed by retrying until a 2xx (HttpClientResponse.filterStatusOk), with a regression test that puts a 404 stranger on the port first (red without the fix: expected '' to be 'hello').
