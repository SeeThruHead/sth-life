import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { dailyLimit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { addDays, earliest } from "@sth-life/kernel/Day.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import * as Summary from "@sth-life/habits-domain/progress/Summary.ts"
import { CantDefer } from "@sth-life/habits-domain/tracking/Deferral.ts"
import type { DeferHabit, GetCounts, LogHabit, UndoDeferral, UndoEntry, UndoLast } from "./contract.ts"
import { stampOf } from "./stamp.ts"
import { EntryId } from "@sth-life/habits-domain/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"

export const historyDays = 26 * 7

export const logTap = Effect.fnUntraced(function* (input: Action.Input<typeof LogHabit>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today
  const tracking = yield* Tracking

  const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
  const today = yield* days.of(actor.userId)
  const stamp = yield* stampOf(input)

  const forDay = input.forDay ?? today

  const entry = yield* tracking.recordDone(actor.userId, {
    ...stamp,
    habitId: habit.id,
    forDay,
    today,
    limit: dailyLimit(habit)
  })

  yield* catalogue.coverDay(actor.userId, habit, forDay)

  return entry
})

export const undoEntry = Effect.fnUntraced(function* (input: Action.Input<typeof UndoEntry>) {
  const actor = yield* Actor
  const tracking = yield* Tracking
  const stamp = yield* stampOf(input)

  return yield* tracking.retract(actor.userId, { ...stamp, retracts: input.retracts })
})

export const undoLastTap = Effect.fnUntraced(function* (input: Action.Input<typeof UndoLast>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today
  const tracking = yield* Tracking

  const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
  const today = yield* days.of(actor.userId)
  const stamp = yield* stampOf(input)

  return yield* tracking.undoLast(actor.userId, { ...stamp, habitId: habit.id, forDay: input.forDay ?? today })
})

export const deferTap = Effect.fnUntraced(function* (input: Action.Input<typeof DeferHabit>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today
  const tracking = yield* Tracking

  const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
  const today = yield* days.of(actor.userId)
  const stamp = yield* stampOf(input)
  const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
  const groups = yield* catalogue.listGroups(actor.userId)

  const from = earliest(
    today,
    habits.map((each) => each.trackedSince)
  )

  const rows = yield* tracking.dayCounts(actor.userId, { from: today, to: today })
  const deferrals = yield* tracking.deferredDays(actor.userId, { from, to: today })
  const outcome = Summary.deferring({ habits, groups, today, rows, deferrals }, habit.id)

  if (outcome._tag === "Blocked")
    return yield* new CantDefer({ habitId: habit.id, forDay: today, reason: outcome.reason })

  if (outcome._tag === "Defer")
    return [yield* tracking.defer(actor.userId, { ...stamp, habitId: habit.id, forDay: today })]

  return yield* Effect.forEach(outcome.withdraw, (habitId, index) =>
    Effect.flatMap(index === 0 ? Effect.succeed(stamp.entryId) : newId(EntryId), (entryId) =>
      tracking.withdrawDeferral(actor.userId, { ...stamp, entryId, habitId, forDay: today })
    ).pipe(Effect.orDie)
  )
})

export const undeferTap = Effect.fnUntraced(function* (input: Action.Input<typeof UndoDeferral>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today
  const tracking = yield* Tracking

  const habit = yield* catalogue.requireHabit(actor.userId, input.habitId)
  const today = yield* days.of(actor.userId)
  const stamp = yield* stampOf(input)

  return yield* tracking.withdrawDeferral(actor.userId, { ...stamp, habitId: habit.id, forDay: input.forDay ?? today })
})

export const countsFor = Effect.fnUntraced(function* (input: Action.Input<typeof GetCounts>) {
  const actor = yield* Actor
  const catalogue = yield* Catalogue
  const days = yield* Today
  const tracking = yield* Tracking

  const today = yield* days.of(actor.userId)
  const habits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
  const to = input.to ?? today

  const from =
    input.from ??
    earliest(
      addDays(to, -historyDays),
      habits.map((habit) => habit.trackedSince)
    )

  const counts = yield* tracking.dayCounts(actor.userId, { from, to })
  const deferred = yield* tracking.deferredDays(actor.userId, { from, to })

  return { today, from, to, counts, deferred }
})
