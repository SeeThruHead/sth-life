---
id: sl-kn70
status: open
deps: []
links: []
created: 2026-10-29T01:01:23Z
type: feature
priority: 1
assignee: Shane Keulen
parent: sl-e0az
---
# Wish Farm holds part of the treat's share for a reward week, and releases it to the treat or moves it to the saving

A hold: person, reward id, week, amount. Holds never take more than the treat would get that week; several holds are independent. Public commands on WishFarmApi: HoldTreat(person, holdId, week, amount) and SettleHold(holdId, perfect). Released: the treat keeps it. Forfeited: the current saving gets it. Keep YNAB in step moves the targets. Rewards off means no holds, everything to the treat.

