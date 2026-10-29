---
id: sl-cfqc
status: closed
deps: []
links: []
created: 2026-10-29T01:01:23Z
type: feature
priority: 1
assignee: Shane Keulen
parent: sl-e0az
---
# Habits draws its own Reward section in the habit sheet when the Rewards service is in its layer graph

Effect.serviceOption(Rewards); the suite provides the layer when rewards runs. Section below the editor actions with amount and start, stop, edit; sheets checked.


## Notes

**2026-10-29T01:22:35Z**

Built. Habits' features/rewards: GetRewards (null when the Rewards service isn't in the layer graph), StartReward, ChangeReward, StopReward; remote calls run in Handler.prepared's prepare step, outside the transaction; the person is personOf('habits', subject). The suite gives Habits the layer with App.optional(habits, 'rewards', remote), which provides it only when rewards is in SUITE_PEERS (platform App.optional, tested). The habit sheet has a Reward field with the editor's other fields, above the action row: off (explained, Set up a reward), setting up or changing (amount in dollars through AmountInput, Start reward / Save amount, Cancel), running (amount, Change, Stop, recent weeks), unavailable (reason). Sheets read at phone and desktop width; a States story shows every state.
