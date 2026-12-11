import { Array as Arr, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import type { ExpenseId, IncomeId } from "../../kernel/Ids.ts"
import { Cents } from "../../kernel/Money.ts"
import { ExpenseCadence, ExpenseName } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import { IncomeCadence, IncomeName } from "./Income.ts"
import type { Income } from "./Income.ts"

export const LinkedIncome = Schema.Struct({
  budgetId: Schema.String,
  name: IncomeName,
  cadence: IncomeCadence,
  amount: Cents,
  next: Day
})

export type LinkedIncome = typeof LinkedIncome.Type

export const LinkedExpense = Schema.Struct({
  budgetId: Schema.String,
  name: ExpenseName,
  cadence: ExpenseCadence,
  amount: Cents,
  categoryIds: Schema.Array(Schema.String)
})

export type LinkedExpense = typeof LinkedExpense.Type

type Amounts = Arr.NonEmptyReadonlyArray<{ readonly from: Day; readonly amount: Cents }>

const withAmount = (amounts: Amounts, amount: Cents, today: Day): Amounts =>
  Arr.lastNonEmpty(amounts).amount === amount
    ? amounts
    : Arr.append(
        amounts.filter((each) => each.from < today),
        { from: today, amount }
      )

export const mergeIncome = (known: Income | undefined, linked: LinkedIncome, today: Day, id: IncomeId): Income =>
  known === undefined
    ? {
        id,
        name: linked.name,
        cadence: linked.cadence,
        landing: "onTheDay",
        amounts: [{ from: today, amount: linked.amount }],
        startsOn: today,
        budgetId: linked.budgetId,
        nextPay: linked.next
      }
    : {
        ...known,
        name: linked.name,
        cadence: linked.cadence,
        nextPay: linked.next,
        amounts: withAmount(known.amounts, linked.amount, today)
      }

export const mergeExpense = (known: Expense | undefined, linked: LinkedExpense, today: Day, id: ExpenseId): Expense =>
  known === undefined
    ? {
        id,
        name: linked.name,
        kind: "bill",
        cadence: linked.cadence,
        amounts: [{ from: today, amount: linked.amount }],
        startsOn: today,
        budgetId: linked.budgetId,
        fundedFrom: linked.categoryIds
      }
    : {
        ...known,
        name: linked.name,
        cadence: linked.cadence,
        fundedFrom: linked.categoryIds,
        amounts: withAmount(known.amounts, linked.amount, today)
      }
