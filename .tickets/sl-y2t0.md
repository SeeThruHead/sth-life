---
id: sl-y2t0
status: open
deps: []
links: []
created: 2026-10-25T16:15:24Z
type: bug
priority: 2
assignee: Shane Keulen
---
# scripts/ci/local fails in a worktree: the Dagger check copies .git, which there is only a pointer to the main checkout's .git/worktrees folder, so git fails inside the container with exit 128

Seen 2026-10-25 running scripts/ci/local suite from a worktrunk worktree: 'fatal: not a git repository: /Users/sth/code/sth-life/.git/worktrees/<name>'. Fix: the Dagger check leaves .git out of the source and indexes the same files in a fresh repository inside the container. moon hashes file contents, so cache keys stay the same; prove it with a remote cache hit for tasks already run on the host.

