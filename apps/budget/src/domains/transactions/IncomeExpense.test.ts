import { assert, describe, it } from "@effect/vitest"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { incomeExpense } from "./IncomeExpense.ts"

const january = Month.make("2026-01")
const february = Month.make("2026-02")
const march = Month.make("2026-03")
const groups = [
  { id: "bills", name: "Bills", categories: [{ id: "rent", name: "Rent" }] },
  {
    id: "living",
    name: "Living",
    categories: [
      { id: "groceries", name: "Groceries" },
      { id: "coffee", name: "Coffee" }
    ]
  },
  { id: "fun", name: "Fun", categories: [{ id: "games", name: "Games" }] }
]
const names: Record<string, string> = { acme: "ACME Corp", gig: "Gig" }
const nameOf = (key: string) => names[key] ?? key

const income = [
  { month: january, key: "acme", amount: dollars(3500) },
  { month: february, key: "acme", amount: dollars(3500) },
  { month: february, key: "gig", amount: dollars(200) },
  { month: march, key: "bonus", amount: dollars(999) }
]
const spending = [
  { month: january, key: "groceries", amount: dollars(-400) },
  { month: february, key: "groceries", amount: dollars(-350) },
  { month: february, key: "groceries", amount: dollars(50) },
  { month: january, key: "rent", amount: dollars(-1800) },
  { month: february, key: "rent", amount: dollars(-1800) }
]

describe("income vs expense", () => {
  it("income by source, expenses by group and category, net income and the savings ratio for each month", () => {
    const report = incomeExpense([january, february], income, spending, groups, nameOf)

    assert.deepStrictEqual(
      report.income.map((row) => [row.name, row.months, row.average, row.total]),
      [
        ["ACME Corp", [dollars(3500), dollars(3500)], dollars(3500), dollars(7000)],
        ["Gig", [dollars(0), dollars(200)], dollars(100), dollars(200)]
      ]
    )
    assert.deepStrictEqual(report.incomeTotal.months, [dollars(3500), dollars(3700)])
    assert.deepStrictEqual(
      report.groups.map((group) => [group.name, group.months, group.categories.map((row) => [row.name, row.months])]),
      [
        ["Bills", [dollars(1800), dollars(1800)], [["Rent", [dollars(1800), dollars(1800)]]]],
        ["Living", [dollars(400), dollars(300)], [["Groceries", [dollars(400), dollars(300)]]]]
      ]
    )
    assert.deepStrictEqual(report.expenseTotal.months, [dollars(2200), dollars(2100)])
    assert.deepStrictEqual(report.net.months, [dollars(1300), dollars(1600)])
    assert.deepStrictEqual(report.net.total, dollars(2900))
    assert.deepStrictEqual(report.savingsRatio, [1300 / 3500, 1600 / 3700])
    assert.strictEqual(report.periodSavingsRatio, 2900 / 7200)
  })

  it("a month with no income has no savings ratio, and no months at all averages to nothing", () => {
    const report = incomeExpense([march, Month.make("2026-04")], [], spending, groups, nameOf)
    assert.deepStrictEqual(report.savingsRatio, [null, null])
    assert.strictEqual(report.periodSavingsRatio, null)
    assert.deepStrictEqual(report.groups, [])
    assert.strictEqual(incomeExpense([], income, spending, groups, nameOf).net.average, milliunits(0))
    assert.deepStrictEqual(
      incomeExpense([march], income, [], groups, nameOf).income.map((row) => row.name),
      ["bonus"]
    )
  })
})
