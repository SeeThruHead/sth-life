import { Option, Schema } from "effect"
import type { Budgeted } from "./Ledger.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import type { MonthRollup } from "./Rollup.ts"

export const CategoryMonth = Schema.Struct({
  categoryId: CategoryId,
  assigned: Milliunits,
  activity: Milliunits,
  available: Milliunits
})

export type CategoryMonth = typeof CategoryMonth.Type

export const Spending = Schema.Struct({ categoryId: CategoryId, payee: Schema.String, amount: Milliunits })

export type Spending = typeof Spending.Type

export const BudgetMonth = Schema.Struct({
  month: Month,
  leftover: Milliunits,
  inflows: Milliunits,
  categories: Schema.Array(CategoryMonth),
  lastMonth: Schema.Array(CategoryMonth),
  spending: Schema.Array(Spending),
  assignedLater: Schema.optionalKey(Milliunits)
})

export type BudgetMonth = typeof BudgetMonth.Type

const nothing = (categoryId: CategoryId): CategoryMonth => ({
  categoryId,
  assigned: milliunits(0),
  activity: milliunits(0),
  available: milliunits(0)
})

export const monthOf = (budget: BudgetMonth, categoryId: CategoryId): CategoryMonth =>
  Option.getOrElse(Option.fromNullishOr(budget.categories.find((entry) => entry.categoryId === categoryId)), () =>
    nothing(categoryId)
  )

export const spendingOf = (budget: BudgetMonth, categoryId: CategoryId): ReadonlyArray<Spending> =>
  budget.spending.filter((entry) => entry.categoryId === categoryId)

export type Totals = { readonly assigned: Milliunits; readonly activity: Milliunits; readonly available: Milliunits }

const sum = (entries: ReadonlyArray<CategoryMonth>, field: keyof Totals): Milliunits =>
  milliunits(entries.reduce((total, entry) => total + entry[field], 0))

const totalsOf = (entries: ReadonlyArray<CategoryMonth>): Totals => ({
  assigned: sum(entries, "assigned"),
  activity: sum(entries, "activity"),
  available: sum(entries, "available")
})

export const totalsFor = (budget: BudgetMonth, categoryIds: ReadonlyArray<CategoryId>): Totals =>
  totalsOf(categoryIds.map((categoryId) => monthOf(budget, categoryId)))

export const monthTotals = (budget: BudgetMonth): Totals => totalsOf(budget.categories)

const withAssigned = (entry: CategoryMonth, amount: Milliunits): CategoryMonth => ({
  ...entry,
  assigned: amount,
  available: milliunits(entry.available + amount - entry.assigned)
})

const replaced = (budget: BudgetMonth, entry: CategoryMonth): ReadonlyArray<CategoryMonth> =>
  budget.categories.some((existing) => existing.categoryId === entry.categoryId)
    ? budget.categories.map((existing) => (existing.categoryId === entry.categoryId ? entry : existing))
    : [...budget.categories, entry]

export const assign = (budget: BudgetMonth, categoryId: CategoryId, amount: Milliunits): BudgetMonth => ({
  ...budget,
  categories: replaced(budget, withAssigned(monthOf(budget, categoryId), amount))
})

const shifted = (budget: BudgetMonth, end: Budgeted, change: number): BudgetMonth =>
  end._tag === "Category"
    ? assign(budget, end.categoryId, milliunits(monthOf(budget, end.categoryId).assigned + change))
    : budget

export const movedMoney = (budget: BudgetMonth, from: Budgeted, to: Budgeted, amount: Milliunits): BudgetMonth =>
  shifted(shifted(budget, from, 0 - amount), to, amount)

export const readyToAssign = (budget: BudgetMonth): Milliunits =>
  milliunits(budget.leftover + budget.inflows - monthTotals(budget).assigned - (budget.assignedLater ?? 0))

export type Breakdown = {
  readonly leftover: Milliunits
  readonly inflows: Milliunits
  readonly assigned: Milliunits
  readonly assignedLater: Milliunits
  readonly ready: Milliunits
}

export const breakdownOf = (budget: BudgetMonth): Breakdown => ({
  leftover: budget.leftover,
  inflows: budget.inflows,
  assigned: monthTotals(budget).assigned,
  assignedLater: budget.assignedLater ?? milliunits(0),
  ready: readyToAssign(budget)
})

export type Goal = { readonly categoryId: CategoryId; readonly target: Milliunits | null }

const assignEach = (
  budget: BudgetMonth,
  goals: ReadonlyArray<Goal>,
  amount: (goal: Goal, entry: CategoryMonth) => Option.Option<Milliunits>
): BudgetMonth =>
  goals.reduce(
    (current, goal) =>
      Option.match(amount(goal, monthOf(current, goal.categoryId)), {
        onNone: () => current,
        onSome: (value) => assign(current, goal.categoryId, value)
      }),
    budget
  )

const lastEntry = (budget: BudgetMonth, categoryId: CategoryId): Option.Option<CategoryMonth> =>
  Option.fromNullishOr(budget.lastMonth.find((entry) => entry.categoryId === categoryId))

const nonZero = (value: number): Option.Option<Milliunits> =>
  value === 0 ? Option.none() : Option.some(milliunits(value))

export const AutoAssign = Schema.Literals([
  "underfunded",
  "assignedLastMonth",
  "spentLastMonth",
  "resetAssigned",
  "resetAvailable"
])

export type AutoAssign = typeof AutoAssign.Type

export const autoAssigned = (budget: BudgetMonth, kind: AutoAssign, goals: ReadonlyArray<Goal>): BudgetMonth => {
  switch (kind) {
    case "underfunded":
      return assignEach(budget, goals, (goal, entry) =>
        Option.map(nonZero(underfundedBy(goal.target, entry)), (short) => milliunits(entry.assigned + short))
      )
    case "assignedLastMonth":
      return assignEach(budget, goals, (goal) =>
        Option.flatMap(lastEntry(budget, goal.categoryId), (entry) => nonZero(entry.assigned))
      )
    case "spentLastMonth":
      return assignEach(budget, goals, (goal) =>
        Option.flatMap(lastEntry(budget, goal.categoryId), (entry) => nonZero(Math.abs(entry.activity)))
      )
    case "resetAssigned":
      return assignEach(budget, goals, (_goal, entry) =>
        entry.assigned === 0 ? Option.none() : Option.some(milliunits(0))
      )
    case "resetAvailable":
      return assignEach(budget, goals, (_goal, entry) =>
        entry.available === 0 ? Option.none() : Option.some(milliunits(entry.assigned - entry.available))
      )
  }
}

export type Assignment = { readonly categoryId: CategoryId; readonly amount: Milliunits }

export const autoAssignments = (
  budget: BudgetMonth,
  kind: AutoAssign,
  goals: ReadonlyArray<Goal>
): ReadonlyArray<Assignment> => {
  const after = autoAssigned(budget, kind, goals)

  return goals.flatMap((goal) => {
    const amount = monthOf(after, goal.categoryId).assigned

    return amount === monthOf(budget, goal.categoryId).assigned ? [] : [{ categoryId: goal.categoryId, amount }]
  })
}

export const underfundedTotal = (budget: BudgetMonth, goals: ReadonlyArray<Goal>): Milliunits =>
  milliunits(goals.reduce((total, goal) => total + underfundedBy(goal.target, monthOf(budget, goal.categoryId)), 0))

const lastMonthOf = (budget: BudgetMonth, categoryIds: ReadonlyArray<CategoryId>): ReadonlyArray<CategoryMonth> =>
  budget.lastMonth.filter((entry) => categoryIds.includes(entry.categoryId))

export const assignedLastMonth = (budget: BudgetMonth, categoryIds: ReadonlyArray<CategoryId>): Milliunits =>
  milliunits(lastMonthOf(budget, categoryIds).reduce((total, entry) => total + entry.assigned, 0))

export const spentLastMonth = (budget: BudgetMonth, categoryIds: ReadonlyArray<CategoryId>): Milliunits =>
  milliunits(lastMonthOf(budget, categoryIds).reduce((total, entry) => total + Math.abs(entry.activity), 0))

export type Filter = "all" | "overspent" | "underfunded" | "available"

export const matches = (filter: Filter, target: Milliunits | null, entry: CategoryMonth): boolean => {
  switch (filter) {
    case "all":
      return true
    case "overspent":
      return entry.available < 0
    case "underfunded":
      return target !== null && entry.assigned < target
    case "available":
      return entry.available > 0
  }
}

export const overspentCount = (budget: BudgetMonth): number =>
  budget.categories.filter((entry) => entry.available < 0).length

export type TargetFunding = { readonly targetMet: boolean; readonly underfunded: boolean }

export const targetFunding = (target: Milliunits | null, entry: CategoryMonth): TargetFunding => {
  const amount = target ?? 0

  if (amount <= 0) return { targetMet: false, underfunded: false }

  return { targetMet: entry.assigned >= amount, underfunded: entry.assigned < amount }
}

export const underfundedBy = (target: Milliunits | null, entry: CategoryMonth): Milliunits =>
  milliunits(Math.max(0, (target ?? 0) - entry.assigned))

const shown = (rollup: MonthRollup | undefined): ReadonlyArray<CategoryMonth> =>
  (rollup?.categories ?? []).map((category) => ({
    categoryId: category.categoryId,
    assigned: category.assigned,
    activity: category.activity,
    available: category.available
  }))

export const budgetMonthFrom = (
  month: Month,
  current: MonthRollup | undefined,
  previous: MonthRollup | undefined,
  spending: ReadonlyArray<Spending>,
  assignedLater: Milliunits = milliunits(0)
): BudgetMonth => {
  const here = current?.month === month ? current : undefined

  return {
    month,
    leftover: here?.readyCarried ?? milliunits(0),
    inflows: here?.inflows ?? milliunits(0),
    categories: shown(here),
    lastMonth: shown(previous),
    spending,
    ...(assignedLater === 0 ? {} : { assignedLater })
  }
}
