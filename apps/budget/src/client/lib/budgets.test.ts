import { assert, describe, it } from "@effect/vitest"
import { BudgetId } from "../../kernel/Ids.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import * as Sample from "../sample/sample.ts"
import { StoreId } from "@sth-life/kernel/Ids.ts"
import { copyPlaceOf, openStoreOf, unstarted } from "./budgets.ts"

const mine = BudgetId.make("01900000-0000-7000-8000-e00000000001")
const household = BudgetId.make("01900000-0000-7000-8000-e00000000002")
const gone = BudgetId.make("01900000-0000-7000-8000-e0000000000f")

const copyInto = (budgetId: BudgetId) =>
  Sample.copying.copy === null ? Sample.copying : { ...Sample.copying, copy: { ...Sample.copying.copy, budgetId } }

describe("the open budget", () => {
  it("lives in its own store", () => {
    assert.strictEqual(openStoreOf(Sample.budgets), StoreId.make("01900000-0000-7000-8000-e00000000001"))
  })
})

describe("the start page", () => {
  it("is only for an open budget nobody has named yet, the one a new account starts with", () => {
    const named = { id: mine, name: BudgetName.make("Home") }
    assert.isTrue(unstarted({ open: mine, budgets: [{ id: mine, name: null }] }))
    assert.isFalse(unstarted({ open: mine, budgets: [named] }))
    assert.isFalse(unstarted({ open: household, budgets: [named, { id: household, name: BudgetName.make("Side") }] }))
    assert.isFalse(unstarted(Sample.budgets))
  })
})

describe("where the YNAB copy writes", () => {
  it("is nowhere without a copy, here when it writes into the open budget, else the budget it writes into", () => {
    assert.deepStrictEqual(copyPlaceOf(Sample.connected, Sample.budgets), { _tag: "None" })
    assert.deepStrictEqual(copyPlaceOf(copyInto(mine), Sample.budgets), { _tag: "Here" })
    assert.deepStrictEqual(copyPlaceOf(copyInto(household), Sample.budgets), {
      _tag: "Elsewhere",
      name: BudgetName.make("Household 2025")
    })
    assert.deepStrictEqual(copyPlaceOf(copyInto(gone), Sample.budgets), {
      _tag: "Elsewhere",
      name: "another budget"
    })
  })
})
