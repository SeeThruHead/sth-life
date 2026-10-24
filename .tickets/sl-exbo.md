---
id: sl-exbo
status: in_progress
deps: [sl-qo8q]
links: []
created: 2026-10-24T12:46:20Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-ry2m
---
# Suite image and deploy: one Dockerfile and workflow building every app, homelab stack life (one container, a Traefik router per app), data moved to life/data/<app>

Step 3. Production cutover moves data folders and removes the habits and wish-farm stacks: confirm with Shane before cutover.


## Notes

**2026-10-24T17:11:38Z**

2026-10-24: built and committed on branch sk/suite-deploy (54fcb4c), not pushed: Shane paused all pushes. Suite image smoke-tested locally (both apps healthy, a failing app restarts without taking the other down). Stack draft and cutover steps in ~/tmp/investigations/sl-exbo/.
