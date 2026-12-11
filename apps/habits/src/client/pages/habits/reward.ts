import { Option, Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import type { Overview, RewardView, WeekView } from "@sth-life/rewards-contract/Rewards.ts"
import { AmountInput, dollarsOf, money } from "@sth-life/habits-domain/rewards/Amount.ts"

export const rewardForm = Form.make({ amount: AmountInput })

export const RewardDraft = Schema.Struct({ amount: Form.Text, rewardId: Schema.NullOr(RewardId) })

export type RewardDraft = typeof RewardDraft.Type

export const suggested = "100"

export const newDraft: RewardDraft = { amount: Form.filled(suggested), rewardId: null }

export const draftFor = (reward: RewardView): RewardDraft => ({
  amount: Form.filled(dollarsOf(reward.amount)),
  rewardId: reward.id
})

export type WeekLine = { readonly label: string; readonly text: string }

export type RewardState =
  | { readonly _tag: "Unavailable"; readonly reason: string }
  | { readonly _tag: "Off" }
  | { readonly _tag: "Editing"; readonly draft: RewardDraft }
  | {
      readonly _tag: "On"
      readonly reward: RewardView
      readonly amount: string
      readonly weeks: ReadonlyArray<WeekLine>
    }

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export const weekLabel = (week: string): string =>
  `Week of ${months[Number(week.slice(5, 7)) - 1] ?? ""} ${Number(week.slice(8, 10))}`

const wish = (week: WeekView): string => week.wishName ?? "the treat"

const wording: { readonly [S in WeekView["state"]]: (week: WeekView) => string } = {
  holding: () => "Holding back money from the treat",
  waiting: (week) => `${money(week.amount)} held back from ${wish(week)} until the week ends`,
  treat: (week) => `Perfect week: ${money(week.amount)} went back to ${wish(week)}`,
  saving: (week) => `Not perfect: ${money(week.amount)} went to ${week.wishName ?? "the saving"}`,
  nothing: (week) => `Nothing held: ${week.note ?? "the treat had nothing to hold"}`,
  stuck: (week) => `Trying again: ${week.note ?? "something went wrong"}`
}

export const weekLine = (week: WeekView): WeekLine => ({ label: weekLabel(week.week), text: wording[week.state](week) })

export const rewardState = (
  rewards: Overview | null,
  habitId: string,
  draft: Option.Option<RewardDraft>
): RewardState | null => {
  if (rewards === null) return null

  if (rewards.unavailable !== null) return { _tag: "Unavailable", reason: rewards.unavailable }

  if (Option.isSome(draft)) return { _tag: "Editing", draft: draft.value }
  const reward = rewards.rewards.find((each) => each.habitId === habitId)

  if (reward === undefined) return { _tag: "Off" }

  return { _tag: "On", reward, amount: money(reward.amount), weeks: reward.weeks.map(weekLine) }
}
