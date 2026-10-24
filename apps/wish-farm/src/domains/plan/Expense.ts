import { Schema } from "effect"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { inMonthOn, monthsFrom } from "../../kernel/Calendar.ts"
import { ExpenseId } from "../../kernel/Ids.ts"
import { Cents } from "../../kernel/Money.ts"
import { DayOfMonth, Month } from "./Income.ts"

export const ExpenseName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name the expense" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("ExpenseName"))
export type ExpenseName = typeof ExpenseName.Type

export const ExpenseNameInput = Schema.Trim.pipe(Schema.decodeTo(ExpenseName))

export const ExpenseKind = Schema.Literals(["bill", "debt", "fun"])
export type ExpenseKind = typeof ExpenseKind.Type

export const ExpenseCadence = Schema.Union([
  Schema.TaggedStruct("Monthly", { day: DayOfMonth }),
  Schema.TaggedStruct("Biweekly", { from: Day }),
  Schema.TaggedStruct("Yearly", { month: Month, day: DayOfMonth }),
  Schema.TaggedStruct("Once", { day: Day })
])
export type ExpenseCadence = typeof ExpenseCadence.Type

export const ExpenseAmount = Schema.Struct({ from: Day, amount: Cents })
export type ExpenseAmount = typeof ExpenseAmount.Type

export const Balance = Schema.Struct({ amount: Cents, asOf: Day })
export type Balance = typeof Balance.Type

export const Expense = Schema.Struct({
  id: ExpenseId,
  name: ExpenseName,
  kind: ExpenseKind,
  cadence: ExpenseCadence,
  amounts: Schema.NonEmptyArray(ExpenseAmount),
  startsOn: Day,
  endsOn: Schema.optionalKey(Day),
  balance: Schema.optionalKey(Balance),
  budgetId: Schema.optionalKey(Schema.String)
})
export type Expense = typeof Expense.Type

export type Due = { readonly day: Day; readonly amount: Cents }

const monthsCovering = (from: Day, to: Day): ReadonlyArray<Day> =>
  monthsFrom(from, Math.ceil(daysBetween(from, to) / 28) + 2)

const dayInMonth = (month: Day, monthNumber: number): boolean => Number(month.slice(5, 7)) === monthNumber

const occurrences = (cadence: ExpenseCadence, from: Day, to: Day): ReadonlyArray<Day> => {
  if (cadence._tag === "Once") return [cadence.day]
  if (cadence._tag === "Biweekly") {
    const first = Math.max(0, Math.ceil(daysBetween(cadence.from, from) / 14))

    return Array.from({ length: Math.ceil(daysBetween(from, to) / 14) + 1 }, (_, index) =>
      addDays(cadence.from, (first + index) * 14)
    )
  }
  if (cadence._tag === "Yearly")
    return monthsCovering(from, to)
      .filter((month) => dayInMonth(month, cadence.month))
      .map((month) => inMonthOn(month, cadence.day))

  return monthsCovering(from, to).map((month) => inMonthOn(month, cadence.day))
}

const amountOn = (amounts: ReadonlyArray<ExpenseAmount>, day: Day): Cents | undefined =>
  amounts.filter((amount) => amount.from <= day).at(-1)?.amount

const active = (expense: Expense, day: Day): boolean => {
  if (day < expense.startsOn) return false

  return expense.endsOn === undefined || day <= expense.endsOn
}

export const dueDates = (expense: Expense, from: Day, to: Day): ReadonlyArray<Due> =>
  occurrences(expense.cadence, from, to).flatMap((day) => {
    const amount = amountOn(expense.amounts, day)
    const inWindow = day >= from && day <= to

    return amount !== undefined && inWindow && active(expense, day) ? [{ day, amount }] : []
  })

export class ExpenseNotFound extends Schema.TaggedError<ExpenseNotFound, { readonly brand: unique symbol }>()(
  "ExpenseNotFound",
  { expenseId: ExpenseId }
) {
  override get message() {
    return "That expense isn't in the plan"
  }
}
