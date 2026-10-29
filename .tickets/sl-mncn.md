---
id: sl-mncn
status: closed
deps: []
links: []
created: 2026-10-29T01:01:23Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-e0az
---
# Rewards unit: each reward has its own amount; weekly run holds in Wish Farm, waits for the score, settles; no YNAB

Drop the Habit reward category, Ready to Assign check and connector calls. Contract RpcGroup with the person in each payload, served on the internal path. Remove slice middleware.


## Notes

**2026-10-29T01:14:01Z**

Built. packages/rewards-contract: RewardsApi (GetOverview, StartReward with amount, ChangeReward, StopReward; person in each payload) served by the rewards unit on the internal path; Remote.ts has the Rewards service an app reads optionally and remote, its layer over Internal.client. The weekly run: hold (WishFarm.HoldTreat with the run id as hold id; a refusal or nothing to hold ends the week with a note), wait for the score, settle (WishFarm.SettleHold; refusals and outages retry). A changed amount applies from the next week begun. YNAB is no longer called by rewards.
