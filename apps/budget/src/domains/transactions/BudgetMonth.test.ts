import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import {
  assign,
  autoAssigned,
  autoAssignments,
  budgetMonthFrom,
  assignedLastMonth,
  breakdownOf,
  matches,
  overspentCount,
  readyToAssign,
  spentLastMonth,
  totalsFor,
  underfundedTotal,
  monthOf,
  monthTotals,
  movedMoney,
  spendingOf,
  targetFunding,
  underfundedBy
} from "./BudgetMonth.ts"
import type { BudgetMonth } from "./BudgetMonth.ts"
import type { Budgeted } from "./Ledger.ts"

const rent = CategoryId.make("01900000-0000-7000-8000-000000000001")
const food = CategoryId.make("01900000-0000-7000-8000-000000000002")
const fresh = CategoryId.make("01900000-0000-7000-8000-000000000003")

const budget: BudgetMonth = {
  month: Month.make("2026-02"),
  leftover: dollars(800),
  inflows: dollars(2000),
  categories: [
    { categoryId: rent, assigned: dollars(1800), activity: dollars(-1800), available: dollars(0) },
    { categoryId: food, assigned: dollars(500), activity: dollars(-320), available: dollars(180) }
  ],
  lastMonth: [
    { categoryId: rent, assigned: dollars(1800), activity: dollars(-1800), available: dollars(0) },
    { categoryId: food, assigned: dollars(450), activity: dollars(-470), available: dollars(-20) }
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
    assert.strictEqual(readyToAssign(budget), dollars(500))
    const more = assign(budget, food, dollars(600))
    assert.strictEqual(readyToAssign(more), dollars(400))
    assert.deepStrictEqual(monthOf(more, food), {
      categoryId: food,
      assigned: dollars(600),
      activity: dollars(-320),
      available: dollars(280)
    })
    const started = assign(budget, fresh, dollars(50))
    assert.strictEqual(readyToAssign(started), dollars(450))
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
          const before = readyToAssign(budget) + monthTotals(budget).available
          const after = assign(budget, id, milliunits(amount))

          return readyToAssign(after) + monthTotals(after).available === before
        }
      )
    )
  })

  it("ready to assign is what was left over plus this month's inflows, less what's assigned", () => {
    assert.deepStrictEqual(breakdownOf(budget), {
      leftover: dollars(800),
      inflows: dollars(2000),
      assigned: dollars(2300),
      assignedLater: dollars(0),
      ready: dollars(500)
    })
    assert.deepStrictEqual(breakdownOf({ ...budget, assignedLater: dollars(450) }).ready, dollars(50))
  })

  it("auto-assign fills each underfunded target, and the resets zero what's assigned or what's available", () => {
    const goals = [
      { categoryId: food, target: dollars(600) },
      { categoryId: rent, target: dollars(1800) },
      { categoryId: fresh, target: null }
    ]

    assert.strictEqual(underfundedTotal(budget, goals), dollars(100))
    const filled = autoAssigned(budget, "underfunded", goals)
    assert.strictEqual(monthOf(filled, food).assigned, dollars(600))
    assert.strictEqual(readyToAssign(filled), dollars(400))
    assert.strictEqual(underfundedTotal(filled, goals), dollars(0))

    const cleared = autoAssigned(budget, "resetAssigned", goals)
    assert.deepStrictEqual(
      cleared.categories.map((entry) => [entry.assigned, entry.available]),
      [
        [dollars(0), dollars(-1800)],
        [dollars(0), dollars(-320)]
      ]
    )
    const emptied = autoAssigned(budget, "resetAvailable", goals)
    assert.deepStrictEqual(
      emptied.categories.map((entry) => [entry.assigned, entry.available]),
      [
        [dollars(1800), dollars(0)],
        [dollars(320), dollars(0)]
      ]
    )
    assert.strictEqual(readyToAssign(emptied), dollars(680))
    assert.deepStrictEqual(autoAssigned(emptied, "resetAvailable", goals), emptied)
    assert.deepStrictEqual(autoAssigned(cleared, "resetAssigned", goals), cleared)
  })

  it("the assignments an auto-assign sets are only the categories it changes, at their new amounts", () => {
    const goals = [
      { categoryId: food, target: dollars(600) },
      { categoryId: rent, target: dollars(1800) }
    ]

    assert.deepStrictEqual(autoAssignments(budget, "underfunded", goals), [{ categoryId: food, amount: dollars(600) }])
    assert.deepStrictEqual(autoAssignments(budget, "resetAssigned", goals), [
      { categoryId: food, amount: dollars(0) },
      { categoryId: rent, amount: dollars(0) }
    ])
    assert.deepStrictEqual(autoAssignments(autoAssigned(budget, "underfunded", goals), "underfunded", goals), [])
  })

  it("last month's assigned and spent totals count only the categories asked about", () => {
    assert.strictEqual(assignedLastMonth(budget, [rent, food]), dollars(2250))
    assert.strictEqual(spentLastMonth(budget, [food]), dollars(470))
    assert.strictEqual(spentLastMonth(budget, []), dollars(0))
  })

  it("the quick filters pick overspent, underfunded or available categories, and count the overspent ones", () => {
    const entry = (available: number, assigned = 100) => ({
      categoryId: food,
      assigned: dollars(assigned),
      activity: dollars(0),
      available: dollars(available)
    })

    assert.isTrue(matches("all", null, entry(0)))
    assert.isTrue(matches("overspent", null, entry(-1)))
    assert.isFalse(matches("overspent", null, entry(0)))
    assert.isTrue(matches("underfunded", dollars(200), entry(0)))
    assert.isFalse(matches("underfunded", null, entry(0)))
    assert.isFalse(matches("underfunded", dollars(100), entry(0)))
    assert.isTrue(matches("available", null, entry(5)))
    assert.isFalse(matches("available", null, entry(0)))
    assert.strictEqual(
      overspentCount(
        autoAssigned(budget, "resetAssigned", [
          { categoryId: rent, target: null },
          { categoryId: food, target: null }
        ])
      ),
      2
    )
  })

  it("last month's assigned or spent amounts can be assigned again, skipping categories with nothing then", () => {
    const goals = [
      { categoryId: rent, target: null },
      { categoryId: food, target: null },
      { categoryId: fresh, target: null }
    ]

    const zeroed = {
      ...budget,
      lastMonth: [
        ...budget.lastMonth,
        { categoryId: fresh, assigned: dollars(0), activity: dollars(0), available: dollars(0) }
      ]
    }

    const again = autoAssigned(zeroed, "assignedLastMonth", goals)
    assert.strictEqual(monthOf(again, food).assigned, dollars(450))
    assert.strictEqual(monthOf(again, fresh).assigned, dollars(0))
    const spent = autoAssigned(zeroed, "spentLastMonth", goals)
    assert.strictEqual(monthOf(spent, food).assigned, dollars(470))
    assert.strictEqual(spent.categories.length, 2)
    assert.deepStrictEqual(autoAssigned(budget, "assignedLastMonth", [{ categoryId: fresh, target: null }]), budget)
  })
})

describe("the budget screen's month from the stored rollups", () => {
  const groceries = CategoryId.make("01900000-0000-7000-8000-000000000101")
  const march = Month.make("2026-03")

  const rolled = {
    month: march,
    inflows: dollars(3500),
    assigned: dollars(400),
    overspent: dollars(0),
    readyCarried: dollars(120),
    readyToAssign: dollars(3220),
    categories: [
      {
        categoryId: groceries,
        assigned: dollars(400),
        activity: dollars(-90),
        carried: dollars(30),
        available: dollars(340),
        cashOverspent: dollars(0),
        creditOverspent: dollars(0)
      }
    ]
  }

  it("shows what was carried in as left over, this month's inflows and categories, and last month's for comparison", () => {
    const shown = budgetMonthFrom(march, rolled, { ...rolled, month: Month.make("2026-02") }, [])
    assert.deepStrictEqual(budgetMonthFrom(march, rolled, undefined, [], dollars(75)).assignedLater, dollars(75))
    assert.deepStrictEqual(shown, {
      month: march,
      leftover: dollars(120),
      inflows: dollars(3500),
      categories: [{ categoryId: groceries, assigned: dollars(400), activity: dollars(-90), available: dollars(340) }],
      lastMonth: [{ categoryId: groceries, assigned: dollars(400), activity: dollars(-90), available: dollars(340) }],
      spending: []
    })
    assert.strictEqual(readyToAssign(shown), dollars(3220))
  })

  it("a month with nothing stored is empty", () => {
    assert.deepStrictEqual(budgetMonthFrom(march, undefined, undefined, []), {
      month: march,
      leftover: milliunits(0),
      inflows: milliunits(0),
      categories: [],
      lastMonth: [],
      spending: []
    })
    assert.deepStrictEqual(
      budgetMonthFrom(march, { ...rolled, month: Month.make("2026-04") }, undefined, []).categories,
      []
    )
  })
})

const held = (month: BudgetMonth) => readyToAssign(month) + monthTotals(month).available

describe("moving money in a month", () => {
  const ends = fc.constantFrom<Budgeted>(
    { _tag: "ReadyToAssign" },
    { _tag: "Category", categoryId: rent },
    { _tag: "Category", categoryId: food },
    { _tag: "Category", categoryId: fresh }
  )

  it("never makes or loses money: Ready to Assign plus every category's available stays the same", () => {
    fc.assert(
      fc.property(ends, ends, fc.integer({ min: 1, max: 5_000_000 }), (from, to, amount) => {
        const after = movedMoney(budget, from, to, milliunits(amount))

        return held(after) === held(budget)
      })
    )
  })

  it("takes the amount from one end and gives it to the other", () => {
    const after = movedMoney(
      budget,
      { _tag: "Category", categoryId: food },
      { _tag: "Category", categoryId: fresh },
      dollars(30)
    )

    assert.deepStrictEqual(
      [monthOf(after, food).available, monthOf(after, fresh).available, readyToAssign(after)],
      [dollars(150), dollars(30), readyToAssign(budget)]
    )
  })
})
