import { Schema } from "effect"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month, addMonths, monthOf } from "../../kernel/Month.ts"
import { Placement } from "./Ledger.ts"
import type { Recorded } from "./Ledger.ts"
import { Flag, Memo } from "./Transaction.ts"

export const Every = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 366 })).pipe(Schema.brand("Every"))
export type Every = typeof Every.Type

export const DayOfMonth = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 31 })).pipe(
  Schema.brand("DayOfMonth")
)
export type DayOfMonth = typeof DayOfMonth.Type

export const Repeat = Schema.Union([
  Schema.TaggedStruct("Once", {}),
  Schema.TaggedStruct("Days", { every: Every }),
  Schema.TaggedStruct("Weeks", { every: Every }),
  Schema.TaggedStruct("Months", { every: Every }),
  Schema.TaggedStruct("TwiceAMonth", { first: DayOfMonth, second: DayOfMonth })
])
export type Repeat = typeof Repeat.Type

export const Schedule = Schema.Struct({
  id: ScheduledTransactionId,
  accountId: AccountId,
  payeeId: Schema.NullOr(PayeeId),
  amount: Milliunits,
  memo: Memo,
  flag: Flag,
  placement: Placement,
  repeat: Repeat,
  start: Day,
  ends: Schema.NullOr(Day)
})
export type Schedule = typeof Schedule.Type

const daysIn = (month: Month): number => Number(addDays(Day.make(`${addMonths(month, 1)}-01`), -1).slice(8, 10))

export const onDay = (month: Month, day: number): Day =>
  Day.make(`${month}-${String(Math.min(day, daysIn(month))).padStart(2, "0")}`)

const monthsApart = (from: Month, to: Month): number =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7))

const indexes = (count: number): ReadonlyArray<number> =>
  Array.from({ length: Math.max(Math.floor(count) + 1, 1) }, (_, index) => index)

const candidates = (schedule: Schedule, through: Day): ReadonlyArray<Day> => {
  const start = schedule.start
  const repeat = schedule.repeat
  const span = daysBetween(start, through)
  const months = monthsApart(monthOf(start), monthOf(through))
  switch (repeat._tag) {
    case "Once":
      return [start]
    case "Days":
      return indexes(span / repeat.every).map((index) => addDays(start, index * repeat.every))
    case "Weeks":
      return indexes(span / (repeat.every * 7)).map((index) => addDays(start, index * repeat.every * 7))
    case "Months":
      return indexes(months / repeat.every).map((index) =>
        onDay(addMonths(monthOf(start), index * repeat.every), Number(start.slice(8, 10)))
      )
    case "TwiceAMonth":
      return indexes(months)
        .map((index) => addMonths(monthOf(start), index))
        .flatMap((month) => [onDay(month, repeat.first), onDay(month, repeat.second)].toSorted())
  }
}

export const dueBetween = (schedule: Schedule, after: Day | null, through: Day): ReadonlyArray<Day> =>
  [...new Set(candidates(schedule, through))].filter((day) => {
    if (day < schedule.start) return false
    if (day > through) return false
    if (schedule.ends !== null && day > schedule.ends) return false

    return after === null || day > after
  })

export const nextOn = (schedule: Schedule, after: Day | null): Day | undefined =>
  dueBetween(schedule, after, addDays(after ?? schedule.start, 800))[0]

export type Due = { readonly scheduleId: ScheduledTransactionId; readonly on: Day; readonly transaction: Recorded }

export const entriesDue = (
  schedule: Schedule,
  lastEntered: Day | null,
  today: Day,
  newId: (on: Day) => TransactionId
): ReadonlyArray<Due> =>
  dueBetween(schedule, lastEntered, today).map((on) => ({
    scheduleId: schedule.id,
    on,
    transaction: {
      id: newId(on),
      accountId: schedule.accountId,
      date: on,
      payeeId: schedule.payeeId,
      amount: schedule.amount,
      memo: schedule.memo,
      flag: schedule.flag,
      cleared: "uncleared",
      approved: false,
      externalId: null,
      placement: schedule.placement
    }
  }))
