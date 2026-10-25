---
id: sl-tasl
status: closed
deps: []
links: []
created: 2026-10-21T14:56:19Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-smlr
---
# Deploy shapes: one container per app and the whole stack in one container, from this repo


## Notes

**2026-10-25T16:32:51Z**

Verified 2026-10-25: the whole stack runs in one container (apps/suite, its Dockerfile, homelab stack life), and APPS picks which apps a container runs (Runner.SettingsConfig), so one app per container is the same image with APPS=<app>. Shane settled that production runs one container, not one per app. Images that hold only some apps (budget with Wish Farm) are bud-i4ls.
