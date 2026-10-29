import { Schema } from "effect"
import { Rpc, RpcGroup } from "effect/rpc"
import { SliceCaller } from "@sth-life/framework/SliceContract.ts"
import { Day } from "@sth-life/kernel/Day.ts"

export const slice = "rewards"

export class RewardsRefused extends Schema.TaggedError<RewardsRefused, { readonly brand: unique symbol }>()(
  "RewardsRefused",
  { reason: Schema.String }
) {
  override get message() {
    return this.reason
  }
}

export const RewardId = Schema.String.check(Schema.isUUID()).pipe(Schema.brand("RewardId"))
export type RewardId = typeof RewardId.Type

export const Cents = Schema.Int.check(Schema.isGreaterThan(0)).pipe(Schema.brand("Cents"))
export type Cents = typeof Cents.Type

export const WeekState = Schema.Literals(["holding", "waiting", "treat", "saving", "kept", "skipped", "stuck"])
export type WeekState = typeof WeekState.Type

export const WeekView = Schema.Struct({
  week: Day,
  state: WeekState,
  wishName: Schema.NullOr(Schema.String),
  note: Schema.NullOr(Schema.String)
})
export type WeekView = typeof WeekView.Type

export const RewardView = Schema.Struct({
  id: RewardId,
  habitId: Schema.String,
  habitName: Schema.String,
  amount: Cents,
  weeks: Schema.Array(WeekView)
})
export type RewardView = typeof RewardView.Type

export const Overview = Schema.Struct({
  unavailable: Schema.NullOr(Schema.String),
  rewards: Schema.Array(RewardView)
})
export type Overview = typeof Overview.Type

export const GetOverview = Rpc.make("GetOverview", { success: Overview, error: RewardsRefused })

export const StartReward = Rpc.make("StartReward", {
  payload: { habitId: Schema.String, habitName: Schema.String, today: Day },
  success: RewardView,
  error: RewardsRefused
})

export const StopReward = Rpc.make("StopReward", {
  payload: { rewardId: RewardId },
  error: RewardsRefused
})

export const RewardsApi = RpcGroup.make(GetOverview, StartReward, StopReward).middleware(SliceCaller)
