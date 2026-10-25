---
id: sl-nd48
status: closed
deps: []
links: []
created: 2026-10-25T18:33:41Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A secret on a command line shows up in the process list and in the timeout wrapper's report: scripts/ci/image-exists passed the registry token to curl with -u, and AGENTS.md showed MOON_CACHE_TOKEN=$(cat ...) as the way to set the cache token

Rig rule from 2026-10-25 (an admin token leaked through the timeout wrapper). image-exists now gives curl the credentials through --config on stdin; AGENTS.md sets the cache token with the shell's read builtin. The other CI scripts already pass tokens through the environment, stdin or a credential helper.

