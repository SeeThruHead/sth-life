import { Schema } from "effect"
import { StoreId } from "@sth-life/kernel/Ids.ts"
import { BudgetId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"

export class BudgetNotFound extends Schema.TaggedError<BudgetNotFound, { readonly brand: unique symbol }>()(
  "BudgetNotFound",
  { budgetId: BudgetId }
) {
  override get message() {
    return "That budget doesn't exist"
  }
}

export const firstBudget = (userId: UserId): BudgetId => BudgetId.make(userId)

export const storeOfBudget = (budgetId: BudgetId): StoreId => StoreId.make(budgetId)
