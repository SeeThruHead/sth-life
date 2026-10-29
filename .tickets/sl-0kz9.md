---
id: sl-0kz9
status: closed
deps: []
links: []
created: 2026-10-29T06:36:29Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Nightly fails on budget-legacy: its moon.yml declares an e2e task the app never had

Dagger runs an app's e2e when moon.yml declares one; budget-legacy has no index.html, vite.config.ts or e2e folder, so vite build fails with UNRESOLVED_ENTRY every night.

