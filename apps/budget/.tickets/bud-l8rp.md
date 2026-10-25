---
id: bud-l8rp
status: closed
deps: []
links: []
created: 2026-10-25T14:10:58Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# New budget app from scratch on the framework

budget is rebuilt from scratch (2026-10-25). The earlier React and Mantine app moves to apps/budget-legacy as the reference. The new apps/budget starts from Wish Farm's scaffold: identity, sign-in (password and Pocket ID), settings (appearance, agents, hide from agents, admin backup), MCP, LiveStore sync, telemetry, the desk and phone shells, an empty Budget page, and Storybook. Nothing is moved over from legacy.

