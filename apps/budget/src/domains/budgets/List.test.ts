import { assert, describe, it } from "@effect/vitest"
import { StoreId } from "@sth-life/kernel/Ids.ts"
import { BudgetId, UserId } from "../../kernel/Ids.ts"
import { BudgetNotFound, firstBudget, storeOfBudget } from "./List.ts"

describe("a person's budgets", () => {
  it("the first is named after the person, each lives in its own store, and a missing one says so", () => {
    const shane = UserId.make("01900000-0000-7000-8000-000000000001")
    const side = BudgetId.make("01900000-0000-7000-8000-000000000002")

    assert.strictEqual(firstBudget(shane), BudgetId.make("01900000-0000-7000-8000-000000000001"))
    assert.strictEqual(storeOfBudget(side), StoreId.make("01900000-0000-7000-8000-000000000002"))
    assert.strictEqual(new BudgetNotFound({ budgetId: side }).message, "That budget doesn't exist")
  })
})
