---
id: sl-ejbm
status: closed
deps: []
links: []
created: 2026-10-21T14:56:19Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-smlr
---
# Move prod habits deploys from the habits repo to sth-life once proven


## Notes

**2026-10-21T17:07:53Z**

2026-10-21 ~13:07 EDT: prod habits now runs the LiveStore build from sth-life (homelab f993e4d, image from a80af24). Data: prod was switched to staging's database (staging was the complete record: 80 imported events + 14 from the phone; prod's only extra was the 03:00 diet slip, also in staging). Prod data before the switch is backed up at /home/sth/docker-apps/habits-backups/data-before-livestore-20261021-170722. Gitea sth/habits archived. habits-staging still runs (old image) until Shane moves his Home Screen app to habits.sthloc.vip; anything logged there from now on is not copied.
