---
id: sl-yje2
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# The rewards flow: reward settings, the weekly run, the reward slice in Habits and Wish Farm


## Notes

**2026-10-29T00:03:24Z**

Built. apps/rewards (unit 'rewards', port 3005, no front end): rewards_rewards (one running reward per person and habit) and rewards_weeks (a reward's weeks and their run ids), plus the framework workflow tables. RewardWeek(rewardId, person, habitId, week, amount) steps: room (Budget.CurrentMonth: is there $250 in Ready to Assign; its month is used for the hold), category (EnsureCategory 'Wish Farm'/'Habit reward'), hold (Assign +250000 milliunits, command id <run>:hold), wait for score:<person>:<habit>:<week>, pay (FundCurrentWish treat on a score of 1, else saving; if refused, the other kind; if both refused the money stays in Habit reward). A week that can't be held is skipped with the reason. Habits' v1.HabitWeekScored (bus subscription) delivers the score and begins the next week's run for each running reward on that habit, both inside the subscription's transaction; the worker (every 5 s) drives runs. Starting a reward begins the current week's run (week = weekStart of the host's today). The slice (packages/rewards-slice: Api.ts RPC with SliceCaller, client/Slot.ts update and commands, client/components/RewardSlot.ts views, client/RewardsClient.ts) refuses with a reason when the person isn't a shared Pocket ID person, a needed unit isn't running, or YNAB isn't connected. Peers treats a refusal from YNAB or Wish Farm as permanent and anything else (including a peer's defect) as an outage the run retries. Known gap: a week Habits never scores (no scheduled days) stops the chain for that reward.
