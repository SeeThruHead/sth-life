import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import type { ExpenseCadence } from "./Expense.ts"
import { DayOfMonth } from "./Income.ts"
import type { IncomeCadence } from "./Income.ts"

export const IncomeChoice = Schema.Literals(["twiceAMonth", "weekly", "everyOtherWeek", "monthly", "yearly", "once"])

export type IncomeChoice = typeof IncomeChoice.Type

export const ExpenseChoice = Schema.Literals(["monthly", "everyOtherWeek", "yearly", "spreadYearly", "once"])

export type ExpenseChoice = typeof ExpenseChoice.Type

const DayText = Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/, { message: "Pick a date" }))

export const DayInput = Schema.Trim.pipe(Schema.decodeTo(DayText), Schema.decodeTo(Day))

const dayOf = (on: Day) => DayOfMonth.make(Number(on.slice(8, 10)))

const monthOf = (on: Day) => Number(on.slice(5, 7))

export const incomeCadenceOf = (choice: IncomeChoice, on: Day): IncomeCadence => {
  if (choice === "twiceAMonth") return { _tag: "SemiMonthly" }

  if (choice === "weekly") return { _tag: "Weekly", from: on }

  if (choice === "everyOtherWeek") return { _tag: "Biweekly", from: on }

  if (choice === "monthly") return { _tag: "Monthly", day: dayOf(on) }

  return choice === "yearly" ? { _tag: "Yearly", month: monthOf(on), day: dayOf(on) } : { _tag: "Once", day: on }
}

export type Charged = { readonly cadence: ExpenseCadence; readonly amount: Cents }

export const expenseOf = (choice: ExpenseChoice, on: Day, amount: Cents): Charged => {
  if (choice === "spreadYearly") return { cadence: { _tag: "Monthly", day: dayOf(on) }, amount: cents(amount / 12) }

  if (choice === "everyOtherWeek") return { cadence: { _tag: "Biweekly", from: on }, amount }

  if (choice === "monthly") return { cadence: { _tag: "Monthly", day: dayOf(on) }, amount }

  return choice === "yearly"
    ? { cadence: { _tag: "Yearly", month: monthOf(on), day: dayOf(on) }, amount }
    : { cadence: { _tag: "Once", day: on }, amount }
}

const nextOn = (today: Day, month: number, day: number): Day =>
  Day.make(`${today.slice(0, 4)}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`)

export const choiceOf = (cadence: IncomeCadence): IncomeChoice => {
  if (cadence._tag === "SemiMonthly") return "twiceAMonth"

  if (cadence._tag === "Weekly") return "weekly"

  if (cadence._tag === "Biweekly") return "everyOtherWeek"

  if (cadence._tag === "Monthly") return "monthly"

  return cadence._tag === "Yearly" ? "yearly" : "once"
}

export const dateOf = (cadence: IncomeCadence, today: Day): Day => {
  if (cadence._tag === "Biweekly") return cadence.from

  if (cadence._tag === "Weekly") return cadence.from

  if (cadence._tag === "Once") return cadence.day

  if (cadence._tag === "Yearly") return nextOn(today, cadence.month, cadence.day)

  return cadence._tag === "Monthly" ? nextOn(today, monthOf(today), cadence.day) : today
}
