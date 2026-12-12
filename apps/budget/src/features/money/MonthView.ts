import { Schema } from "effect"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { CategoryName, GroupName, shownGroups } from "../../domains/configuration/Category.ts"
import type { Category, CategoryGroup } from "../../domains/configuration/Category.ts"
import { monthOf, readyToAssign } from "../../domains/transactions/BudgetMonth.ts"
import type { BudgetMonth } from "../../domains/transactions/BudgetMonth.ts"

export const CategoryLine = Schema.Struct({
  categoryId: CategoryId,
  name: CategoryName,
  assigned: Milliunits,
  activity: Milliunits,
  available: Milliunits
})

export type CategoryLine = typeof CategoryLine.Type

export const GroupLine = Schema.Struct({
  groupId: CategoryGroupId,
  name: GroupName,
  categories: Schema.Array(CategoryLine)
})

export type GroupLine = typeof GroupLine.Type

export const MonthView = Schema.Struct({
  month: Month,
  readyToAssign: Milliunits,
  groups: Schema.Array(GroupLine)
})

export type MonthView = typeof MonthView.Type

const categoryLine = (budget: BudgetMonth, category: Category): CategoryLine => {
  const amounts = monthOf(budget, category.id)

  return {
    categoryId: category.id,
    name: category.name,
    assigned: amounts.assigned,
    activity: amounts.activity,
    available: amounts.available
  }
}

const groupLine = (budget: BudgetMonth, group: CategoryGroup): GroupLine => ({
  groupId: group.id,
  name: group.name,
  categories: group.categories.map((category) => categoryLine(budget, category))
})

export const monthView = (groups: ReadonlyArray<CategoryGroup>, budget: BudgetMonth): MonthView => ({
  month: budget.month,
  readyToAssign: readyToAssign(budget),
  groups: shownGroups(groups).map((group) => groupLine(budget, group))
})
