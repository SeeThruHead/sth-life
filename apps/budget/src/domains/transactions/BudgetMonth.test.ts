import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { assign, totalsFor, monthOf, monthTotals, spendingOf, targetFunding, underfundedBy } from "./BudgetMonth.ts"
import type { BudgetMonth } from "./BudgetMonth.ts"

const rent = CategoryId.make("01900000-0000-7000-8000-000000000001")
const food = CategoryId.make("01900000-0000-7000-8000-000000000002")
const fresh = CategoryId.make("01900000-0000-7000-8000-000000000003")

const budget: BudgetMonth = {
  month: Month.make("2026-02"),
  readyToAssign: dollars(500),
  categories: [
    { categoryId: rent, assigned: dollars(1800), activity: dollars(-1800), available: dollars(0) },
    { categoryId: food, assigned: dollars(500), activity: dollars(-320), available: dollars(180) }
  ],
  spending: [
    { categoryId: food, payee: "Loblaws", amount: dollars(-85.92) },
    { categoryId: rent, payee: "Landlord", amount: dollars(-1800) }
  ]
}

describe("BudgetMonth", () => {
  it("a category with nothing this month reads as zeros", () => {
    assert.deepStrictEqual(monthOf(budget, fresh), {
      categoryId: fresh,
      assigned: dollars(0),
      activity: dollars(0),
      available: dollars(0)
    })
    assert.deepStrictEqual(
      spendingOf(budget, food).map((entry) => entry.payee),
      ["Loblaws"]
    )
  })

  it("assigning moves the difference between ready to assign and the category's available money", () => {
    const more = assign(budget, food, dollars(600))
    assert.strictEqual(more.readyToAssign, dollars(400))
    assert.deepStrictEqual(monthOf(more, food), {
      categoryId: food,
      assigned: dollars(600),
      activity: dollars(-320),
      available: dollars(280)
    })
    const started = assign(budget, fresh, dollars(50))
    assert.strictEqual(started.readyToAssign, dollars(450))
    assert.strictEqual(monthOf(started, fresh).available, dollars(50))
  })

  it("a group's totals and the month's totals add up its categories", () => {
    assert.deepStrictEqual(totalsFor(budget, [rent, fresh]), {
      assigned: dollars(1800),
      activity: dollars(-1800),
      available: dollars(0)
    })
    assert.deepStrictEqual(monthTotals(budget), {
      assigned: dollars(2300),
      activity: dollars(-2120),
      available: dollars(180)
    })
  })

  it("a target is met once enough is assigned, and says how much is still needed", () => {
    const entry = monthOf(budget, food)
    assert.deepStrictEqual(targetFunding(null, entry), { targetMet: false, underfunded: false })
    assert.deepStrictEqual(targetFunding(dollars(500), entry), { targetMet: true, underfunded: false })
    assert.deepStrictEqual(targetFunding(dollars(600), entry), { targetMet: false, underfunded: true })
    assert.strictEqual(underfundedBy(dollars(600), entry), dollars(100))
    assert.strictEqual(underfundedBy(null, entry), dollars(0))
  })

  it("assigning never creates or loses money: ready to assign plus everything available stays the same", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000, max: 10_000_000 }),
        fc.constantFrom(rent, food, fresh),
        (amount, id) => {
          const before = budget.readyToAssign + monthTotals(budget).available
          const after = assign(budget, id, milliunits(amount))

          return after.readyToAssign + monthTotals(after).available === before
        }
      )
    )
  })
})
