import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { Cents, Overview, RewardId, RewardView, RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import { HabitId } from "@sth-life/habits-domain/Ids.ts"

export const GetRewards = Action.query("GetRewards", {
  description:
    "The rewards on your habits, when the rewards app runs alongside Habits (null when it doesn't): for each, the habit, the amount held back from Wish Farm's treat each week, and recent weeks (holding, waiting for the week to end, treat when a perfect week gave the money back to the treat, saving when it went to the saving instead, nothing when nothing could be held, stuck when it's being retried). unavailable says why rewards can't be used yet. Pass habitId for just that habit's reward.",
  input: { habitId: Schema.optionalKey(HabitId) },
  success: Schema.NullOr(Overview),
  error: Schema.Never
})

export const StartReward = Action.command("StartReward", {
  description:
    "Put a reward on a habit: each week, amount (cents) of what Wish Farm puts toward the treat is held back; a perfect week of the habit gives it back to the treat, any other week sends it to the saving. One reward per habit.",
  input: { habitId: HabitId, amount: Cents },
  success: RewardView,
  error: RewardsRefused
})

export const ChangeReward = Action.command("ChangeReward", {
  description: "Change how much a reward holds each week (cents), from the next week on.",
  input: { rewardId: RewardId, amount: Cents },
  success: RewardView,
  error: RewardsRefused
})

export const StopReward = Action.command("StopReward", {
  description: "Stop a reward. A week already held still settles when it ends.",
  input: { rewardId: RewardId },
  success: Schema.Void,
  error: RewardsRefused
})

export const RewardsApi = RpcGroup.make(GetRewards.rpc, StartReward.rpc, ChangeReward.rpc, StopReward.rpc)

export const RewardsTools = Toolkit.make(GetRewards.tool, StartReward.tool, ChangeReward.tool, StopReward.tool)
