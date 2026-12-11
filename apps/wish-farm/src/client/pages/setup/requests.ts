import { Match, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Balance, ExpenseCadence, ExpenseKind, ExpenseName } from "../../../domains/plan/Expense.ts"
import type { Expense } from "../../../domains/plan/Expense.ts"
import { IncomeCadence, IncomeName, PayLanding } from "../../../domains/plan/Income.ts"
import { WishCost, WishName } from "../../../domains/plan/Wish.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { ExpenseId, IncomeId, WishId } from "../../../kernel/Ids.ts"
import { Cents } from "../../../kernel/Money.ts"
import type { OutMessage } from "./update.ts"

const kept = { endsOn: Schema.optionalKey(Day), budgetId: Schema.optionalKey(Schema.String) }

export const Request = Schema.Union([
  Schema.TaggedStruct("CountCash", { cash: Cents, floor: Cents }),
  Schema.TaggedStruct("AddIncome", {
    name: IncomeName,
    cadence: IncomeCadence,
    landing: PayLanding,
    amount: Cents,
    estimate: Schema.optionalKey(Schema.Boolean)
  }),
  Schema.TaggedStruct("ChangeIncome", {
    incomeId: IncomeId,
    name: IncomeName,
    cadence: IncomeCadence,
    landing: PayLanding,
    amount: Cents,
    estimate: Schema.optionalKey(Schema.Boolean),
    ...kept
  }),
  Schema.TaggedStruct("RemoveIncome", { incomeId: IncomeId }),
  Schema.TaggedStruct("AddExpense", {
    name: ExpenseName,
    kind: ExpenseKind,
    cadence: ExpenseCadence,
    amount: Cents,
    balance: Schema.optionalKey(Balance),
    categoryId: Schema.optionalKey(Schema.String)
  }),
  Schema.TaggedStruct("ChangeExpense", {
    expenseId: ExpenseId,
    name: ExpenseName,
    kind: ExpenseKind,
    cadence: ExpenseCadence,
    balance: Schema.optionalKey(Balance),
    newAmount: Schema.NullOr(Schema.Struct({ amount: Cents, from: Day })),
    categoryId: Schema.optionalKey(Schema.String),
    ...kept
  }),
  Schema.TaggedStruct("RemoveExpense", { expenseId: ExpenseId }),
  Schema.TaggedStruct("AddWish", {
    name: WishName,
    cost: WishCost,
    deadline: Schema.optionalKey(Day),
    startsOn: Schema.optionalKey(Day)
  }),
  Schema.TaggedStruct("ChangeWish", {
    wishId: WishId,
    name: WishName,
    cost: WishCost,
    deadline: Schema.optionalKey(Day),
    clearDeadline: Schema.optionalKey(Schema.Boolean),
    startsOn: Schema.optionalKey(Day),
    clearStartsOn: Schema.optionalKey(Schema.Boolean)
  }),
  Schema.TaggedStruct("CloseWish", { wishId: WishId, outcome: Schema.Literals(["bought", "dropped"]) }),
  Schema.TaggedStruct("ReorderWishes", { order: Schema.Array(WishId) })
])

export type Request = typeof Request.Type

type Linked = { readonly endsOn?: Day; readonly budgetId?: string }

const keptOf = (entry: Linked | undefined) => ({
  ...(entry?.endsOn === undefined ? {} : { endsOn: entry.endsOn }),
  ...(entry?.budgetId === undefined ? {} : { budgetId: entry.budgetId })
})

const balanceOf = (balance: Cents | null, existing: Expense | undefined, today: Day) => {
  if (balance === null) return {}

  if (existing?.balance?.amount === balance) return { balance: existing.balance }

  return { balance: { amount: balance, asOf: today } }
}

const amountNow = (expense: Expense): Cents => expense.amounts.at(-1)?.amount ?? Cents.make(0)

const changedAmount = (existing: Expense | undefined, amount: Cents, from: Day) =>
  existing !== undefined && amountNow(existing) === amount ? null : { amount, from }

const deadlineOf = (deadline: Day | null) => (deadline === null ? {} : { deadline })

export type Change = Exclude<OutMessage, { readonly _tag: "LoadCategories" }>

const estimateOf = (average: boolean) => (average ? { estimate: true } : {})

const categoryOf = (categoryId: string | null) => (categoryId === null ? {} : { categoryId })

export const requestOf = (change: Change, plan: PlanView): Request =>
  Match.valueTags(change, {
    SaveCash: ({ cash, floor }): Request => ({ _tag: "CountCash", cash, floor }),
    SaveIncome: ({ id, name, cadence, landing, amount, average }): Request =>
      id === null
        ? { _tag: "AddIncome", name, cadence, landing, amount, ...estimateOf(average) }
        : {
            _tag: "ChangeIncome",
            incomeId: id,
            name,
            cadence,
            landing,
            amount,
            ...estimateOf(average),
            ...keptOf(plan.incomes.find((income) => income.id === id))
          },
    RemoveIncome: ({ id }): Request => ({ _tag: "RemoveIncome", incomeId: id }),
    SaveExpense: ({ id, name, kind, cadence, amount, balance, categoryId }): Request => {
      const existing = plan.expenses.find((expense) => expense.id === id)

      if (id === null)
        return {
          _tag: "AddExpense",
          name,
          kind,
          cadence,
          amount,
          ...balanceOf(balance, existing, plan.today),
          ...categoryOf(categoryId)
        }

      return {
        _tag: "ChangeExpense",
        expenseId: id,
        name,
        kind,
        cadence,
        newAmount: changedAmount(existing, amount, plan.today),
        ...balanceOf(balance, existing, plan.today),
        ...keptOf(existing),
        ...categoryOf(categoryId)
      }
    },
    RemoveExpense: ({ id }): Request => ({ _tag: "RemoveExpense", expenseId: id }),
    SaveWish: ({ id, name, cost, deadline, startsOn }): Request =>
      id === null
        ? { _tag: "AddWish", name, cost, ...deadlineOf(deadline), ...(startsOn === null ? {} : { startsOn }) }
        : {
            _tag: "ChangeWish",
            wishId: id,
            name,
            cost,
            ...(deadline === null ? { clearDeadline: true } : { deadline }),
            ...(startsOn === null ? { clearStartsOn: true } : { startsOn })
          },
    CloseWish: ({ id, outcome }): Request => ({ _tag: "CloseWish", wishId: id, outcome }),
    ReorderWishes: ({ order }): Request => ({ _tag: "ReorderWishes", order })
  })
