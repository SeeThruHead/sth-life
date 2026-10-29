---
id: sl-nc2n
status: closed
deps: []
links: []
created: 2026-10-29T03:19:50Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Rewards overview dies on a weekly run saved by the first design

The first version's RewardWeek run stored its hold step as {held:false,note}; the holds design decodes {amount,wishName,note} and dies, so every Rewards call from Habits shows 'Rewards can't be reached'. A migration restarts runs saved in the old shape.

