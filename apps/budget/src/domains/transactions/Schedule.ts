import { Option, Schema } from "effect"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month, addMonths, monthOf } from "../../kernel/Month.ts"
import { Placement } from "./Ledger.ts"
import type { Recorded } from "./Ledger.ts"
import { assignmentOf } from "./Register.ts"
import { Assignment, Flag, Memo, Payee } from "./Transaction.ts"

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

export type ScheduleDraft = Omit<Schedule, "id">

export class ScheduleNotInFuture extends Schema.TaggedError<ScheduleNotInFuture, { readonly brand: unique symbol }>()(
  "ScheduleNotInFuture",
  { start: Day }
) {
  override get message() {
    return "A schedule starts after today"
  }
}

export const startsInFuture = (start: Day, today: Day): boolean => start > today

export const scheduleStartProblem = (start: Day, today: Day): Option.Option<string> =>
  startsInFuture(start, today) ? Option.none() : Option.some(new ScheduleNotInFuture({ start }).message)

export class ScheduleNotFound extends Schema.TaggedError<ScheduleNotFound, { readonly brand: unique symbol }>()(
  "ScheduleNotFound",
  { scheduleId: ScheduledTransactionId }
) {
  override get message() {
    return "That schedule doesn't exist or has nothing left to enter"
  }
}

export const RepeatChoice = Schema.Literals(["never", "weekly", "biweekly", "monthly", "yearly"])

export type RepeatChoice = typeof RepeatChoice.Type

export const repeatChoices: ReadonlyArray<readonly [RepeatChoice, string]> = [
  ["never", "Doesn't repeat"],
  ["weekly", "Every week"],
  ["biweekly", "Every 2 weeks"],
  ["monthly", "Every month"],
  ["yearly", "Every year"]
]

export const repeatChoiceFrom = (value: string): RepeatChoice => (Schema.is(RepeatChoice)(value) ? value : "never")

const every = (count: number, one: string, many: string): string =>
  count === 1 ? `Every ${one}` : `Every ${String(count)} ${many}`

export const repeatText = (repeat: Repeat): string => {
  switch (repeat._tag) {
    case "Once":
      return "Once"
    case "Days":
      return every(repeat.every, "day", "days")
    case "Weeks":
      return every(repeat.every, "week", "weeks")
    case "Months":
      return repeat.every === 12 ? "Every year" : every(repeat.every, "month", "months")
    case "TwiceAMonth":
      return "Twice a month"
  }
}

export const repeatOf = (choice: RepeatChoice): Repeat => {
  switch (choice) {
    case "never":
      return { _tag: "Once" }
    case "weekly":
      return { _tag: "Weeks", every: Every.make(1) }
    case "biweekly":
      return { _tag: "Weeks", every: Every.make(2) }
    case "monthly":
      return { _tag: "Months", every: Every.make(1) }
    case "yearly":
      return { _tag: "Months", every: Every.make(12) }
  }
}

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

export const entryOn = (schedule: Schedule, on: Day, id: TransactionId, date: Day): Due => ({
  scheduleId: schedule.id,
  on,
  transaction: {
    id,
    accountId: schedule.accountId,
    date,
    payeeId: schedule.payeeId,
    amount: schedule.amount,
    memo: schedule.memo,
    flag: schedule.flag,
    cleared: "uncleared",
    approved: false,
    externalId: null,
    placement: schedule.placement
  }
})

export const enteredOn = (next: Day, today: Day): Day => (next > today ? today : next)

export const Upcoming = Schema.Struct({
  id: ScheduledTransactionId,
  accountId: AccountId,
  next: Day,
  payee: Payee,
  assignment: Assignment,
  memo: Memo,
  amount: Milliunits,
  flag: Flag,
  repeat: Repeat
})

export type Upcoming = typeof Upcoming.Type

export type StoredSchedule = { readonly schedule: Schedule; readonly lastEntered: Day | null; readonly payee: Payee }

const upcomingFrom = ({ schedule, lastEntered, payee }: StoredSchedule): ReadonlyArray<Upcoming> => {
  const next = nextOn(schedule, lastEntered)

  if (next === undefined) return []

  return [
    {
      id: schedule.id,
      accountId: schedule.accountId,
      next,
      payee,
      assignment: assignmentOf(schedule.placement, null),
      memo: schedule.memo,
      amount: schedule.amount,
      flag: schedule.flag,
      repeat: schedule.repeat
    }
  ]
}

export const upcomingOf = (stored: ReadonlyArray<StoredSchedule>): ReadonlyArray<Upcoming> =>
  stored.flatMap(upcomingFrom).toSorted((left, right) => left.next.localeCompare(right.next))
