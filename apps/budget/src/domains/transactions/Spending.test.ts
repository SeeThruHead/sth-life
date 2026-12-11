import { assert, describe, it } from "@effect/vitest"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { Share } from "../../kernel/Ratio.ts"
import { incomeExpense } from "./IncomeExpense.ts"
import { spendingReport } from "./Spending.ts"

const january = Month.make("2026-01")
const february = Month.make("2026-02")
const id = (prefix: string, n: number) => `01900000-0000-7000-8000-${prefix}${String(n).padStart(11, "0")}`
const bills = CategoryGroupId.make(id("b", 1))
const living = CategoryGroupId.make(id("b", 2))
const rent = CategoryId.make(id("c", 1))
const groceries = CategoryId.make(id("c", 2))
const coffee = CategoryId.make(id("c", 3))
const refunds = CategoryId.make(id("c", 4))

const groups = [
  { id: bills, name: "Bills", categories: [{ id: rent, name: "Rent" }] },
  {
    id: living,
    name: "Living",
    categories: [
      { id: groceries, name: "Groceries" },
      { id: coffee, name: "Coffee" },
      { id: refunds, name: "Refunds" }
    ]
  }
]

const spending = [
  { month: january, key: rent, amount: dollars(-1500) },
  { month: february, key: rent, amount: dollars(-1500) },
  { month: january, key: groceries, amount: dollars(-600) },
  { month: february, key: coffee, amount: dollars(-200) },
  { month: february, key: refunds, amount: dollars(40) }
]

describe("spending by category", () => {
  it("each group's share of all spending and its own monthly average, each category's share of its group's spending, largest first", () => {
    const report = spendingReport(incomeExpense([january, february], [], spending, groups, () => "nobody"))

    assert.strictEqual(report.total, dollars(3760))
    assert.strictEqual(report.perMonth, dollars(1880))
    assert.deepStrictEqual(
      report.groups.map((group) => [group.key, group.amount, group.share, group.perMonth]),
      [
        [bills, dollars(3000), Share.make(3000 / 3760), dollars(1500)],
        [living, dollars(760), Share.make(760 / 3760), dollars(380)]
      ]
    )
    assert.deepStrictEqual(
      report.groups[1]?.categories.map((category) => [category.key, category.amount, category.share]),
      [
        [groceries, dollars(600), Share.make(0.75)],
        [coffee, dollars(200), Share.make(0.25)]
      ]
    )
  })

  it("no months and no spending is an empty report", () => {
    const report = spendingReport(incomeExpense([], [], [], groups, () => "nobody"))
    assert.deepStrictEqual(report, { total: milliunits(0), perMonth: milliunits(0), groups: [] })
  })
})
