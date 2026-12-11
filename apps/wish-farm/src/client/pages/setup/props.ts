import { Array as Arr, Match, Option } from "effect"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { IncomeCadence } from "../../../domains/plan/Income.ts"
import type { Wish } from "../../../domains/plan/Wish.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import type { ExpenseId, IncomeId, WishId } from "../../../kernel/Ids.ts"
import { money, shortDay } from "../../lib/format.ts"
import type { Editor, Model } from "./update.ts"

export type Row<Id extends string> = {
  readonly id: Id
  readonly label: string
  readonly detail: string
  readonly linked: boolean
}

export type Debt = { readonly id: ExpenseId; readonly label: string }

export type Props = {
  readonly cash: string
  readonly incomes: ReadonlyArray<Row<IncomeId>>
  readonly expenses: ReadonlyArray<Row<ExpenseId>>
  readonly wishes: ReadonlyArray<Row<WishId>>
  readonly debts: ReadonlyArray<Debt>
  readonly editor: Option.Option<Editor>
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const suffixOf = (day: number): string => {
  if (day % 100 >= 11 && day % 100 <= 13) return "th"

  return ["th", "st", "nd", "rd"][day % 10] ?? "th"
}

const ordinal = (day: number): string => `${day}${suffixOf(day)}`

export const cadenceText = (cadence: IncomeCadence, today: Day): string =>
  Match.valueTags(cadence, {
    SemiMonthly: () => "twice a month",
    Weekly: ({ from }) => `every week from ${shortDay(from, today)}`,
    Biweekly: ({ from }) => `every 2 weeks from ${shortDay(from, today)}`,
    Monthly: ({ day }) => `monthly on the ${ordinal(day)}`,
    Yearly: ({ month, day }) => `yearly on ${day} ${months[month - 1]}`,
    Once: ({ day }) => `once, ${shortDay(day, today)}`
  })

const latest = (amounts: Arr.NonEmptyReadonlyArray<{ readonly amount: number }>): number =>
  Arr.lastNonEmpty(amounts).amount

const wishDetail = (wish: Wish, plan: PlanView): string => {
  const deadline = wish.deadline === undefined ? "" : ` by ${shortDay(wish.deadline, plan.today)}`

  if (wish.cost._tag === "Fixed") return `${money(wish.cost.amount)}${deadline}`

  const paysOff = wish.cost.expenseId
  const debt = plan.expenses.find((expense) => expense.id === paysOff)

  return `Pays off ${debt?.name ?? "a debt"}${deadline}`
}

export const propsFrom = (plan: PlanView, ui: Model): Props => ({
  cash:
    plan.cash === null ? "Not counted yet" : `${money(plan.cash.cash)} on hand, never below ${money(plan.cash.floor)}`,
  incomes: plan.incomes.map((income) => ({
    id: income.id,
    label: income.name,
    detail: [
      `${income.estimate === true ? "About " : ""}${money(latest(income.amounts))} ${cadenceText(income.cadence, plan.today)}`,
      ...(income.landing === "dayBefore" ? ["the day before"] : [])
    ].join(", "),
    linked: income.budgetId !== undefined
  })),
  expenses: plan.expenses.map((expense) => ({
    id: expense.id,
    label: expense.name,
    detail: [
      `${money(latest(expense.amounts))} ${cadenceText(expense.cadence, plan.today)}`,
      ...(expense.balance === undefined ? [] : [`${money(expense.balance.amount)} left`]),
      ...(expense.endsOn === undefined ? [] : [`until ${shortDay(expense.endsOn, plan.today)}`])
    ].join(", "),
    linked: expense.budgetId !== undefined
  })),
  wishes: plan.wishes.map((wish) => ({ id: wish.id, label: wish.name, detail: wishDetail(wish, plan), linked: false })),
  debts: plan.expenses
    .filter((expense) => expense.kind === "debt")
    .map((expense) => ({ id: expense.id, label: expense.name })),
  editor: ui.editor
})

type ExpenseEditor = Extract<Editor, { readonly _tag: "Expense" }>

export type CategoryChoice = { readonly value: string; readonly label: string }

const missing = (editor: ExpenseEditor): ReadonlyArray<CategoryChoice> => {
  if (editor.categoryId === "") return []

  if (editor.categories.some((category) => category.categoryId === editor.categoryId)) return []

  return [{ value: editor.categoryId, label: "The category it's linked to now" }]
}

export const categoryChoices = (editor: ExpenseEditor): ReadonlyArray<CategoryChoice> => {
  if (editor.linked) return []

  const choices = [
    ...missing(editor),
    ...editor.categories.map((category) => ({ value: category.categoryId, label: category.name }))
  ]

  return choices.length === 0 ? [] : [{ value: "", label: "Not linked" }, ...choices]
}
