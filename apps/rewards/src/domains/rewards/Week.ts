import { Schema } from "effect"
import { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import type { Cents, RewardId, WeekView } from "@sth-life/rewards-slice/Api.ts"
import { addDays, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"

export const amount = 25000

export const toMilliunits = (cents: Cents): number => cents * 10

export const firstWeek = (today: Day): Day => weekStart(today)

export const nextWeek = (week: Day): Day => addDays(week, 7)

export const runIdOf = (rewardId: RewardId, week: Day): string => `${rewardId}:${week}`

export const scoreKey = (person: string, habitId: string, week: Day): string => `score:${person}:${habitId}:${week}`

export const kindFor = (perfect: boolean): WishKind => (perfect ? "treat" : "saving")

export const otherKind = (kind: WishKind): WishKind => (kind === "treat" ? "saving" : "treat")

export const Room = Schema.Struct({ month: Schema.String, room: Schema.Boolean })
export type Room = typeof Room.Type

export const hasRoom = (readyToAssign: number, cents: Cents): boolean => readyToAssign >= toMilliunits(cents)

export const Held = Schema.Union([
  Schema.Struct({ held: Schema.Literal(true), categoryId: Schema.String }),
  Schema.Struct({ held: Schema.Literal(false), note: Schema.String })
])
export type Held = typeof Held.Type

export const CategoryFound = Schema.Union([
  Schema.Struct({ found: Schema.Literal(true), categoryId: Schema.String }),
  Schema.Struct({ found: Schema.Literal(false), note: Schema.String })
])
export type CategoryFound = typeof CategoryFound.Type

export const Paid = Schema.Struct({
  kind: Schema.Union([WishKind, Schema.Literal("kept")]),
  wishName: Schema.NullOr(Schema.String),
  note: Schema.NullOr(Schema.String)
})
export type Paid = typeof Paid.Type

export type RunState = {
  readonly week: Day
  readonly status: "running" | "waiting" | "retrying" | "done" | "failed"
  readonly lastError: string | null
  readonly held: Held | null
  readonly paid: Paid | null
}

const unsettled = (run: RunState): WeekView["state"] => {
  if (run.status === "retrying") return "stuck"
  if (run.status === "failed") return "stuck"
  if (run.held === null) return "holding"

  return "waiting"
}

const view = (run: RunState, state: WeekView["state"], wishName: string | null, note: string | null): WeekView => ({
  week: run.week,
  state,
  wishName,
  note
})

const firstLine = (error: string | null): string | null => (error === null ? null : error.split("\n", 1).join(""))

export const weekViewOf = (run: RunState): WeekView => {
  if (run.held !== null && !run.held.held) return view(run, "skipped", null, run.held.note)
  if (run.paid !== null) return view(run, run.paid.kind, run.paid.wishName, run.paid.note)
  const state = unsettled(run)

  return view(run, state, null, state === "stuck" ? firstLine(run.lastError) : null)
}
