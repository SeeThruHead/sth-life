import { Schema } from "effect"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { businessDayBefore, daysInMonth, inMonthOn, isWeekend, monthsFrom } from "../../kernel/Calendar.ts"
import { Cents } from "../../kernel/Money.ts"
import { LumpSumId } from "../../kernel/Ids.ts"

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
).pipe(Schema.brand("LumpSumName"))
export type LumpSumName = typeof LumpSumName.Type

export const LumpSum = Schema.Struct({ id: LumpSumId, name: LumpSumName, amount: Cents, day: Day })
export type LumpSum = typeof LumpSum.Type

export type Payday = { readonly day: Day; readonly amount: Cents }

const slack = 7

export const landsOn = (landing: PayLanding, nominal: Day): Day => {
  if (isWeekend(nominal)) return businessDayBefore(nominal)

  return landing === "dayBefore" ? addDays(nominal, -1) : nominal
}

const monthsCovering = (from: Day, to: Day): ReadonlyArray<Day> =>
  monthsFrom(from, Math.ceil(daysBetween(from, to) / 28) + 2)

const nominalDays = (cadence: PayCadence, from: Day, to: Day): ReadonlyArray<Day> => {
  if (cadence._tag === "Biweekly") {
    const first = Math.ceil(daysBetween(cadence.from, from) / 14)

    return Array.from({ length: Math.ceil(daysBetween(from, to) / 14) + 1 }, (_, index) =>
      addDays(cadence.from, (first + index) * 14)
    )
  }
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

export class LumpSumNotFound extends Schema.TaggedError<LumpSumNotFound, { readonly brand: unique symbol }>()(
  "LumpSumNotFound",
  { lumpSumId: LumpSumId }
) {
  override get message() {
    return "That lump sum isn't in the plan"
  }
}
