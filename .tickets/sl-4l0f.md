---
id: sl-4l0f
status: closed
deps: []
links: []
created: 2026-10-28T23:22:55Z
type: bug
priority: 3
assignee: Shane Keulen
---
# Wish Farm's component tests fail on the first run after package.json changes (Vite re-optimises dependencies mid-run)

Seen three times on 2026-10-28 after a workspace dependency was added to apps/wish-farm/package.json: test:components fails with 'Vitest failed to find the current suite' / 'Failed to fetch dynamically imported module ... setup-file-with-project-annotations.js', and passes on the next run. Vite's optimizeDeps discovers new deps during the browser run and reloads. Likely fix: list the deps in optimizeDeps.include (or entries) in vitest.components.config.ts so the first run doesn't re-optimise. A first CI run after such a change could fail the same way.


## Notes

**2026-10-29T00:11:51Z**

Root cause found: the first story run after a change that pulls a new Effect submodule into the browser (here effect/encoding and effect/http, through the rewards slice's RPC client) makes Vite optimize it mid-run and reload, failing every story file. Reproduced by deleting node_modules/.cache/storybook and fixed by listing both in optimizeDeps.include in Habits' and Wish Farm's vitest.components.config.ts; cold runs pass. A future new submodule in client code needs the same line.
