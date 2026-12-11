import type { StoreId } from "@sth-life/kernel/Ids.ts"
import { storeOfBudget } from "../../domains/budgets/List.ts"
import type { BudgetList } from "../../features/budgets/contract.ts"
import type { YnabCopy } from "../../features/ynab/contract.ts"

export type CopyPlace =
  | { readonly _tag: "None" }
  | { readonly _tag: "Here" }
  | { readonly _tag: "Elsewhere"; readonly name: string }

export const openStoreOf = (budgets: BudgetList): StoreId => storeOfBudget(budgets.open)

export const unstarted = (budgets: BudgetList): boolean =>
  budgets.budgets.some((budget) => budget.id === budgets.open && budget.name === null)

export const copyPlaceOf = (ynab: YnabCopy, budgets: BudgetList): CopyPlace => {
  if (ynab.copy === null) return { _tag: "None" }
  const into = ynab.copy.budgetId

  if (into === budgets.open) return { _tag: "Here" }
  const other = budgets.budgets.find((budget) => budget.id === into)

  return { _tag: "Elsewhere", name: other?.name ?? "another budget" }
}
