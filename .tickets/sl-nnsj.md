---
id: sl-nnsj
status: closed
deps: []
links: []
created: 2026-10-24T03:24:31Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# Planner: two wishes that pay off the same debt break 'more money never delays a wish'

fast-check seed -1043558948 (2000 runs) finds it: Wish 2 (PaysOff E1, deadline 2027-01-02) and Wish 3 (PaysOff E1, no deadline); a 1-cent lump on day 71 delays Wish 3. The planner as first committed (39fbe24) fails the same seed on its first run, so it predates the hold-back change. Decide whether two wishes may pay off one debt (probably reject it in Plan.addWish) or define what the second one means.

