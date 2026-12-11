import type { Overview, RewardView, WeekView } from "@sth-life/rewards-contract/Rewards.ts"
import { money } from "../../lib/format.ts"

export type RewardRow = { readonly label: string; readonly hint: string }

const wish = (week: WeekView, otherwise: string): string => week.wishName ?? otherwise

const wording: { readonly [S in WeekView["state"]]: (week: WeekView) => string } = {
  holding: () => "Holding back this week's money from the treat",
  waiting: (week) => `${money(week.amount)} held back from ${wish(week, "the treat")} until the week ends`,
  treat: (week) => `Last week was perfect: ${money(week.amount)} went back to ${wish(week, "the treat")}`,
  saving: (week) => `Last week wasn't perfect: ${money(week.amount)} went to ${wish(week, "the saving")}`,
  nothing: (week) => `Nothing held this week: ${week.note ?? "the treat had nothing to hold"}`,
  stuck: (week) => `Trying again: ${week.note ?? "something went wrong"}`
}

const rowOf = (reward: RewardView): RewardRow => {
  const latest = reward.weeks[0]

  return {
    label: `${reward.habitName}, ${money(reward.amount)} a week`,
    hint: latest === undefined ? "Starting this week" : wording[latest.state](latest)
  }
}

export const rewardRows = (rewards: Overview | null): ReadonlyArray<RewardRow> => {
  if (rewards === null) return []

  if (rewards.unavailable !== null) return [{ label: "Habit rewards are off", hint: rewards.unavailable }]

  return rewards.rewards.map(rowOf)
}
