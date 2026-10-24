---
id: sl-crb3
status: closed
deps: []
links: [sl-gcpg]
created: 2026-10-23T23:42:19Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-xntr
tags: [setup]
---
# wish-farm: app shell from habits (workspace, moon, lint, CI, Dockerfile, OIDC login, empty FoldKit shell, Storybook)

Create apps/wish-farm as a vertical slice following apps/habits: package.json with the pinned versions, moon.yml with the upstream file group and the split test tasks, tsconfig with diagnostics off, .oxlintrc extending packages/lint, lint/fan-in.json, .gitea/workflows/wishes.yml, Dockerfile, OIDC login through the framework, LiveStore sync through framework SyncBackend/ServerStores, a FoldKit shell with the habits theme tokens and one empty page, Storybook. The shell is the template sl-gcpg (projects) will also use; note in docs/architecture.md what was copied and what should become a generator.

## Acceptance Criteria

bun run check passes in apps/wish-farm; moon run wishes:check passes; CI workflow runs on the app or shared code changing; logging in with Pocket ID shows the empty shell; Storybook opens.

