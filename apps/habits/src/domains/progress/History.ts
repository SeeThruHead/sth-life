import { addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { HabitId } from "../../kernel/Ids.ts"

export type HabitDay = { readonly habitId: HabitId; readonly day: Day; readonly count: number }

export type DeferredDay = { readonly habitId: HabitId; readonly day: Day }

export type History = {
  readonly today: Day
  readonly from: Day
  readonly counts: ReadonlyMap<string, number>
  readonly deferred: ReadonlyMap<HabitId, ReadonlyArray<Day>>
}

const key = (habitId: HabitId, day: Day) => `${habitId}|${day}`

const byHabit = (deferrals: ReadonlyArray<DeferredDay>): ReadonlyMap<HabitId, ReadonlyArray<Day>> =>
  new Map(
    [...new Set(deferrals.map((each) => each.habitId))].map((habitId) => [
      habitId,
      deferrals.filter((each) => each.habitId === habitId).map((each) => each.day)
    ])
  )

export const make = (options: {
  readonly today: Day
  readonly from: Day
  readonly rows: ReadonlyArray<HabitDay>
  readonly deferrals?: ReadonlyArray<DeferredDay>
}): History => ({
  today: options.today,
  from: options.from,
  counts: new Map(options.rows.map((row) => [key(row.habitId, row.day), row.count])),
  deferred: byHabit(options.deferrals ?? [])
})

export const countOn = (history: History, habitId: HabitId, day: Day): number =>
  history.counts.get(key(habitId, day)) ?? 0

export const deferredDays =
  (history: History) =>
  (habitId: HabitId): ReadonlyArray<Day> =>
    history.deferred.get(habitId) ?? []

export const days = (history: History): ReadonlyArray<Day> =>
  Array.from({ length: daysBetween(history.from, history.today) + 1 }, (_, offset) => addDays(history.from, offset))
