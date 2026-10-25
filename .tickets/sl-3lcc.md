---
id: sl-3lcc
status: closed
deps: []
links: []
created: 2026-10-24T00:53:24Z
type: task
priority: 0
assignee: Shane Keulen
parent: sl-xntr
tags: [deploy]
---
# wish-farm: deploy to the homelab at wish-farm.sthloc.vip

Workflow publishes the image and pins it in homelab like habits. homelab: hosts/ubuntu-docker/stacks/wish-farm/compose.yaml (copy of habits: Pocket ID login, Traefik route wish-farm.sthloc.vip, alloy for traces, data under /home/sth/docker-apps/wish-farm), Gatus health check. Needs from Shane: a Pocket ID OIDC client 'wish-farm' with callback https://wish-farm.sthloc.vip/auth/oidc/callback; its secret goes in /home/sth/docker-apps/wish-farm/oidc.env on the host, never in git.

## Acceptance Criteria

Signing in at wish-farm.sthloc.vip with Pocket ID shows the Plan page; Gatus shows wish-farm green; a trace of the sign-in reaches Tempo.


## Notes

**2026-10-25T16:11:13Z**

Verified 2026-10-25: Wish Farm runs in the suite (life stack) at wish-farm.sthloc.vip (200), with a Gatus check in homelab. Closing.
