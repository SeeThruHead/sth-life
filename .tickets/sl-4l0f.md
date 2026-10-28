---
id: sl-4l0f
status: open
deps: []
links: []
created: 2026-10-28T23:22:55Z
type: bug
priority: 3
assignee: Shane Keulen
---
# Wish Farm's component tests fail on the first run after package.json changes (Vite re-optimises dependencies mid-run)

Seen three times on 2026-10-28 after a workspace dependency was added to apps/wish-farm/package.json: test:components fails with 'Vitest failed to find the current suite' / 'Failed to fetch dynamically imported module ... setup-file-with-project-annotations.js', and passes on the next run. Vite's optimizeDeps discovers new deps during the browser run and reloads. Likely fix: list the deps in optimizeDeps.include (or entries) in vitest.components.config.ts so the first run doesn't re-optimise. A first CI run after such a change could fail the same way.

