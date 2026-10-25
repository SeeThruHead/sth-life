import { Option, Schema } from "effect"
import { CategoryId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"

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
  readyToAssign: Milliunits,
  categories: Schema.Array(CategoryMonth),
  spending: Schema.Array(Spending)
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

export const assign = (budget: BudgetMonth, categoryId: CategoryId, amount: Milliunits): BudgetMonth => {
  const before = monthOf(budget, categoryId)

  return {
    ...budget,
    readyToAssign: milliunits(budget.readyToAssign - (amount - before.assigned)),
    categories: replaced(budget, withAssigned(before, amount))
  }
}

export type TargetFunding = { readonly targetMet: boolean; readonly underfunded: boolean }

export const targetFunding = (target: Milliunits | null, entry: CategoryMonth): TargetFunding => {
  const amount = target ?? 0
  if (amount <= 0) return { targetMet: false, underfunded: false }

  return { targetMet: entry.assigned >= amount, underfunded: entry.assigned < amount }
}

export const underfundedBy = (target: Milliunits | null, entry: CategoryMonth): Milliunits =>
  milliunits(Math.max(0, (target ?? 0) - entry.assigned))
