import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { Overview } from "@sth-life/rewards-contract/Rewards.ts"

export const GetRewards = Action.query("GetRewards", {
  description:
    "The habit rewards holding back part of the treat's money, when the rewards app runs alongside Wish Farm (null when it doesn't): for each, the habit, the amount held each week, and recent weeks (holding, waiting for the week to end, treat when a perfect week gave it back, saving when it went to the saving instead, nothing when there was nothing to hold, stuck when it's being retried). Rewards are set up in Habits. Pass habitId for just one.",
  input: { habitId: Schema.optionalKey(Schema.String) },
  success: Schema.NullOr(Overview),
  error: Schema.Never
})

export const RewardsApi = Action.rpcs(GetRewards)

export const RewardsTools = Action.tools(GetRewards)
