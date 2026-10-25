import { assert, describe, it } from "@effect/vitest"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { incomeExpense } from "./IncomeExpense.ts"
import { spendingReport } from "./Spending.ts"

const january = Month.make("2026-01")
const february = Month.make("2026-02")
const groups = [
  { id: "bills", name: "Bills", categories: [{ id: "rent", name: "Rent" }] },
  {
    id: "living",
    name: "Living",
    categories: [
      { id: "groceries", name: "Groceries" },
      { id: "coffee", name: "Coffee" },
      { id: "refunds", name: "Refunds" }
    ]
  }
]
const spending = [
  { month: january, key: "rent", amount: dollars(-1500) },
  { month: february, key: "rent", amount: dollars(-1500) },
  { month: january, key: "groceries", amount: dollars(-600) },
  { month: february, key: "coffee", amount: dollars(-200) },
  { month: february, key: "refunds", amount: dollars(40) }
]

describe("spending by category", () => {
  it("each group's share of all spending, each category's share of its group, largest first, with the monthly average", () => {
    const report = spendingReport(incomeExpense([january, february], [], spending, groups, (key) => key))

    assert.strictEqual(report.total, dollars(3760))
    assert.strictEqual(report.perMonth, dollars(1880))
    assert.strictEqual(report.months, 2)
    assert.deepStrictEqual(
      report.groups.map((group) => [group.name, group.amount, group.share]),
      [
        ["Bills", dollars(3000), 3000 / 3760],
        ["Living", dollars(760), 760 / 3760]
      ]
    )
    assert.deepStrictEqual(
      report.groups[1]?.categories.map((category) => [category.name, category.amount, category.share]),
      [
        ["Groceries", dollars(600), 600 / 760],
        ["Coffee", dollars(200), 200 / 760]
      ]
    )
  })

  it("no months and no spending is an empty report", () => {
    const report = spendingReport(incomeExpense([], [], [], groups, (key) => key))
    assert.deepStrictEqual(report, { total: milliunits(0), perMonth: milliunits(0), months: 0, groups: [] })
  })
})
