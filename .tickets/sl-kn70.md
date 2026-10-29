---
id: sl-kn70
status: closed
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


## Notes

**2026-10-29T01:09:55Z**

Built. HoldTreat(person, holdId, amount) moves up to the current treat's YNAB balance (never more) from its Wish Farm category to 'Habit rewards' in the group 'Wish Farm Holds' (a group Wish Farm's wish logic doesn't read, so the category isn't proposed as an extra wish). Nothing is held when no treat is funded or the treat has no category. SettleHold(person, holdId, perfect) moves the held amount to the treat funded now on a perfect week, else to the saving funded now; with no saving it goes back to the treat. Journal budget_holds (migration 2026103101) records the hold before its move and the settlement before its move, so a retry repeats the same moves with the same command ids. Each hold is its own row, so Gym and Reading holds are independent.
