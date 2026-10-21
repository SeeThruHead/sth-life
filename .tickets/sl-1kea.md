---
id: sl-1kea
status: closed
deps: []
links: []
created: 2026-10-21T14:56:19Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-smlr
---
# Repo shell: Bun workspaces, moon, shared lint, kernel and framework packages, per-app CI


## Notes

**2026-10-21T14:56:24Z**

Done: habits (sk/livestore-app) and budget imported with history via subtree; Bun workspaces with isolated installs; root moon workspace (apps/*, packages/*), app checks depend on package checks; packages/lint (house rules understand packages/<p>/src and @sth-life imports), packages/kernel (100%), packages/framework (43 tests, 100%, Stores keyed by store id); one Dagger module, per-app Gitea workflows; root lefthook; shells for meals and projects; root AGENTS.md and docs/plan.md. habits: check + 40/40 e2e pass in the monorepo; budget: check passes.
