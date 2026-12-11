import { Schema } from "effect"
import { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import type { RewardId, WeekView } from "@sth-life/rewards-contract/Rewards.ts"
import { addDays, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"

export const firstWeek = (today: Day): Day => weekStart(today)

export const nextWeek = (week: Day): Day => addDays(week, 7)

export const runIdOf = (rewardId: RewardId, week: Day): string => `${rewardId}:${week}`

export const scoreKey = (person: string, habitId: string, week: Day): string => `score:${person}:${habitId}:${week}`

export const Held = Schema.Struct({
  amount: Schema.Int,
  wishName: Schema.NullOr(Schema.String),
  note: Schema.NullOr(Schema.String)
})

export type Held = typeof Held.Type

export const Settled = Schema.Struct({
  amount: Schema.Int,
  to: Schema.NullOr(WishKind),
  wishName: Schema.NullOr(Schema.String)
})

export type Settled = typeof Settled.Type

export const nothingHeld = (note: string): Held => ({ amount: 0, wishName: null, note })

export const heldNote = (held: { readonly held: number; readonly wishName: string | null }): string | null => {
  if (held.held > 0) return null

  return held.wishName === null ? "no treat was being funded" : `${held.wishName} had nothing to hold`
}

export type RunState = {
  readonly week: Day
  readonly status: "running" | "waiting" | "retrying" | "done" | "failed"
  readonly lastError: string | null
  readonly held: Held | null
  readonly settled: Settled | null
}

const firstLine = (error: string | null): string | null => (error === null ? null : error.split("\n", 1).join(""))

const view = (run: RunState, rest: Omit<WeekView, "week">): WeekView => ({ week: run.week, ...rest })

const stuck = (run: RunState): boolean => run.status === "retrying" || run.status === "failed"

export const weekViewOf = (run: RunState): WeekView => {
  const amount = run.held?.amount ?? 0

  if (run.settled?.to != null)
    return view(run, { state: run.settled.to, amount, wishName: run.settled.wishName, note: null })

  if (stuck(run)) return view(run, { state: "stuck", amount, wishName: null, note: firstLine(run.lastError) })

  if (run.held === null) return view(run, { state: "holding", amount, wishName: null, note: null })

  if (amount === 0) return view(run, { state: "nothing", amount, wishName: null, note: run.held.note })

  return view(run, { state: "waiting", amount, wishName: run.held.wishName, note: null })
}
