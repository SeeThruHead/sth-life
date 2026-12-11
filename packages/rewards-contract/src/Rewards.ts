import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { Person } from "@sth-life/framework/Person.ts"
import { Day } from "@sth-life/kernel/Day.ts"

export const unit = "rewards"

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

export const Cents = Schema.Int.check(Schema.isGreaterThan(0, { message: "Put more than $0 on it" })).pipe(
  Schema.brand("RewardCents")
)

export type Cents = typeof Cents.Type

export const WeekState = Schema.Literals(["holding", "waiting", "treat", "saving", "nothing", "stuck"])

export type WeekState = typeof WeekState.Type

export const WeekView = Schema.Struct({
  week: Day,
  state: WeekState,
  amount: Schema.Int,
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

const asked = { person: Person }

export const GetOverview = Action.procedure("GetOverview", { payload: asked, success: Overview, error: RewardsRefused })

export const StartReward = Action.procedure("StartReward", {
  payload: { ...asked, habitId: Schema.String, habitName: Schema.String, amount: Cents, today: Day },
  success: RewardView,
  error: RewardsRefused
})

export const ChangeReward = Action.procedure("ChangeReward", {
  payload: { ...asked, rewardId: RewardId, amount: Cents },
  success: RewardView,
  error: RewardsRefused
})

export const StopReward = Action.procedure("StopReward", {
  payload: { ...asked, rewardId: RewardId },
  error: RewardsRefused
})

export const RewardsApi = Action.procedures(GetOverview, StartReward, ChangeReward, StopReward)
