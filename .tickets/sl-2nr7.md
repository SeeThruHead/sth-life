---
id: sl-2nr7
status: closed
deps: []
links: []
created: 2026-10-25T17:01:10Z
type: bug
priority: 2
assignee: Shane Keulen
---
# A worktrunk worktree of sth-life starts with no node_modules: the repo has no post-create hook, so its git hooks and every check fail until someone runs bun install

Seen twice on 2026-10-25 (sk-habits-push-topic, sk-ship-ci-flakes): lefthook failed with 'tsc: command not found'. Fix: .config/wt.toml runs bun install --frozen-lockfile after create; prepare then patches TypeScript and oxlint and installs the hooks.

