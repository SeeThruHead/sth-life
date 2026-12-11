import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { businessDayBefore, daysInMonth, inMonthOn, isWeekend, monthsFrom } from "../../kernel/Calendar.ts"
import { Cents } from "../../kernel/Money.ts"
import { IncomeId, LumpSumId } from "../../kernel/Ids.ts"

export const DayOfMonth = Schema.Int.check(
  Schema.isBetween({ minimum: 1, maximum: 31 }, { message: "Pick a day from 1 to 31" })
).pipe(Schema.brand("DayOfMonth"))

export type DayOfMonth = typeof DayOfMonth.Type

export const PayCadence = Schema.Union([
  Schema.TaggedStruct("SemiMonthly", {}),
  Schema.TaggedStruct("Biweekly", { from: Day }),
  Schema.TaggedStruct("Monthly", { day: DayOfMonth })
])

export type PayCadence = typeof PayCadence.Type

export const Month = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 12 }))

export const PayLanding = Schema.Literals(["onTheDay", "dayBefore"])

export type PayLanding = typeof PayLanding.Type

export const PayAmount = Schema.Struct({ from: Day, net: Cents })

export type PayAmount = typeof PayAmount.Type

export const PaySchedule = Schema.Struct({
  cadence: PayCadence,
  landing: PayLanding,
  amounts: Schema.NonEmptyArray(PayAmount)
})

export type PaySchedule = typeof PaySchedule.Type

export const LumpSumName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name it: a tax refund, a bonus" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("LumpSumName"), Private.name)

export type LumpSumName = typeof LumpSumName.Type

export const LumpSum = Schema.Struct({ id: LumpSumId, name: LumpSumName, amount: Cents, day: Day })

export type LumpSum = typeof LumpSum.Type

export const IncomeName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name it: your pay, a bonus, a refund" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("IncomeName"), Private.name)

export type IncomeName = typeof IncomeName.Type

export const IncomeNameInput = Schema.Trim.pipe(Schema.decodeTo(IncomeName))

export const IncomeCadence = Schema.Union([
  Schema.TaggedStruct("SemiMonthly", {}),
  Schema.TaggedStruct("Weekly", { from: Day }),
  Schema.TaggedStruct("Biweekly", { from: Day }),
  Schema.TaggedStruct("Monthly", { day: DayOfMonth }),
  Schema.TaggedStruct("Yearly", { month: Month, day: DayOfMonth }),
  Schema.TaggedStruct("Once", { day: Day })
])

export type IncomeCadence = typeof IncomeCadence.Type

export const IncomeAmount = Schema.Struct({ from: Day, amount: Cents })

export type IncomeAmount = typeof IncomeAmount.Type

export const Income = Schema.Struct({
  id: IncomeId,
  name: IncomeName,
  cadence: IncomeCadence,
  landing: PayLanding,
  amounts: Schema.NonEmptyArray(IncomeAmount),
  startsOn: Day,
  endsOn: Schema.optionalKey(Day),
  budgetId: Schema.optionalKey(Schema.String),
  nextPay: Schema.optionalKey(Day),
  estimate: Schema.optionalKey(Schema.Boolean)
})

export type Income = typeof Income.Type

export type Payday = { readonly day: Day; readonly amount: Cents }

const slack = 7

export const landsOn = (landing: PayLanding, nominal: Day): Day => {
  if (isWeekend(nominal)) return businessDayBefore(nominal)

  return landing === "dayBefore" ? addDays(nominal, -1) : nominal
}

const monthsCovering = (from: Day, to: Day): ReadonlyArray<Day> =>
  monthsFrom(from, Math.ceil(daysBetween(from, to) / 28) + 2)

const inMonth = (month: Day, number: number): boolean => Number(month.slice(5, 7)) === number

const everyFrom = (start: Day, step: number, from: Day, to: Day): ReadonlyArray<Day> => {
  const first = Math.ceil(daysBetween(start, from) / step)

  return Array.from({ length: Math.ceil(daysBetween(from, to) / step) + 1 }, (_, index) =>
    addDays(start, (first + index) * step)
  )
}

const nominalDays = (cadence: IncomeCadence, from: Day, to: Day): ReadonlyArray<Day> => {
  if (cadence._tag === "Once") return [cadence.day]

  if (cadence._tag === "Yearly")
    return monthsCovering(from, to)
      .filter((month) => inMonth(month, cadence.month))
      .map((month) => inMonthOn(month, cadence.day))

  if (cadence._tag === "Biweekly") return everyFrom(cadence.from, 14, from, to)

  if (cadence._tag === "Weekly") return everyFrom(cadence.from, 7, from, to)

  if (cadence._tag === "Monthly") return monthsCovering(from, to).map((month) => inMonthOn(month, cadence.day))

  return monthsCovering(from, to).flatMap((month) => [inMonthOn(month, 15), inMonthOn(month, daysInMonth(month))])
}

const amountOn = (amounts: ReadonlyArray<PayAmount>, nominal: Day): Cents | undefined =>
  amounts.filter((amount) => amount.from <= nominal).at(-1)?.net

const within = (day: Day, from: Day, to: Day): boolean => day >= from && day <= to

export const paydays = (schedule: PaySchedule, from: Day, to: Day): ReadonlyArray<Payday> =>
  nominalDays(schedule.cadence, addDays(from, -slack), addDays(to, slack)).flatMap((nominal) => {
    const amount = amountOn(schedule.amounts, nominal)
    const day = landsOn(schedule.landing, nominal)

    return amount !== undefined && within(day, from, to) ? [{ day, amount }] : []
  })

const amountFrom = (amounts: ReadonlyArray<IncomeAmount>, nominal: Day): Cents | undefined =>
  amounts.filter((amount) => amount.from <= nominal).at(-1)?.amount

const earning = (income: Income, nominal: Day): boolean => {
  if (nominal < income.startsOn) return false

  if (income.nextPay !== undefined && nominal < income.nextPay) return false

  return income.endsOn === undefined || nominal <= income.endsOn
}

export const incomeDays = (income: Income, from: Day, to: Day): ReadonlyArray<Payday> =>
  nominalDays(income.cadence, addDays(from, -slack), addDays(to, slack)).flatMap((nominal) => {
    const amount = amountFrom(income.amounts, nominal)
    const day = landsOn(income.landing, nominal)

    if (!earning(income, nominal)) return []

    return amount !== undefined && within(day, from, to) ? [{ day, amount }] : []
  })

export class IncomeNotFound extends Schema.TaggedError<IncomeNotFound, { readonly brand: unique symbol }>()(
  "IncomeNotFound",
  { incomeId: IncomeId }
) {
  override get message() {
    return "That income isn't in the plan"
  }
}

export class LumpSumNotFound extends Schema.TaggedError<LumpSumNotFound, { readonly brand: unique symbol }>()(
  "LumpSumNotFound",
  { lumpSumId: LumpSumId }
) {
  override get message() {
    return "That lump sum isn't in the plan"
  }
}
