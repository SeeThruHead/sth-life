---
id: sl-6jaq
status: closed
deps: []
links: []
created: 2026-11-20T17:46:00Z
type: bug
priority: 2
assignee: Shane Keulen
---
# The attribution tests read the wrong files when run from a git hook in a worktree

In a pre-push hook in a worktree, git exports `GIT_DIR`, so `git ls-files` run from `apps/budget-legacy` or `apps/habits` lists paths relative to the repo root while their attribution tests read them relative to the app folder (`ENOENT .config/wt.toml`). This refused pushes from a worktree. Both tests' git calls now run without the hook's `GIT_` variables.

## Notes

**2026-11-20** Reproduced with `GIT_DIR=$(git rev-parse --git-dir) git ls-files` in the app folder (root-relative paths). With the change, `test:related:logic tools/attribution.test.ts` passes with `GIT_DIR` set in both apps.
