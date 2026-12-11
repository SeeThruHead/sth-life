import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day, addDays, daysBetween } from "@sth-life/kernel/Day.ts"
import { addMonths, inMonthOn, monthsFrom } from "../../kernel/Calendar.ts"
import { ExpenseId } from "../../kernel/Ids.ts"
import { Cents } from "../../kernel/Money.ts"
import { DayOfMonth, Month } from "./Income.ts"

export const ExpenseName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name the expense" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("ExpenseName"), Private.name)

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
  budgetId: Schema.optionalKey(Schema.String),
  categoryId: Schema.optionalKey(Schema.String),
  fundedFrom: Schema.optionalKey(Schema.Array(Schema.String))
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

export type Assigned = { readonly categoryId: string; readonly name: string; readonly thisMonth: Cents }

const dueIn = (expense: Expense, month: Day): number =>
  dueDates(expense, month, addDays(addMonths(month, 1), -1)).reduce((sum, due) => sum + due.amount, 0)

type Spending = Expense & { readonly categoryId: string }

const isSpending = (expense: Expense): expense is Spending => expense.categoryId !== undefined

export const assignedIn = (expenses: ReadonlyArray<Expense>, month: Day): ReadonlyArray<Assigned> => {
  const spending = expenses.filter(isSpending)

  return spending
    .filter((expense, index) => spending.findIndex((other) => other.categoryId === expense.categoryId) === index)
    .map((first) => ({
      categoryId: first.categoryId,
      name: first.name,
      thisMonth: Cents.make(
        spending
          .filter((expense) => expense.categoryId === first.categoryId)
          .reduce((sum, expense) => sum + dueIn(expense, month), 0)
      )
    }))
}

const lastByBalance = (expense: Expense): Day | null => {
  const balance = expense.balance

  if (balance === undefined) return null
  const dues = dueDates(expense, addDays(balance.asOf, 1), addDays(balance.asOf, 366 * 30))

  const covering = dues.reduce<{ readonly paid: number; readonly last: Day | null }>(
    (acc, due) => (acc.paid >= balance.amount ? acc : { paid: acc.paid + due.amount, last: due.day }),
    { paid: 0, last: null }
  )

  return covering.paid >= balance.amount ? covering.last : null
}

const lastByEnd = (expense: Expense): Day | null => {
  const endsOn = expense.endsOn

  if (endsOn === undefined) return null

  return dueDates(expense, expense.startsOn, endsOn).at(-1)?.day ?? null
}

export const lastPaymentOf = (expense: Expense): Day | null =>
  [lastByBalance(expense), lastByEnd(expense)].filter((day): day is Day => day !== null).toSorted()[0] ?? null

export const isOver = (expense: Expense, today: Day): boolean => {
  const last = lastPaymentOf(expense)

  return last !== null && last < today
}

export class ExpenseNotFound extends Schema.TaggedError<ExpenseNotFound, { readonly brand: unique symbol }>()(
  "ExpenseNotFound",
  { expenseId: ExpenseId }
) {
  override get message() {
    return "That expense isn't in the plan"
  }
}
