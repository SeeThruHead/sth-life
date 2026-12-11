import { assert, describe, it } from "@effect/vitest"
import { CategoryGroupId, CategoryId, PayeeId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { Ratio } from "../../kernel/Ratio.ts"
import { incomeExpense, incomeOf } from "./IncomeExpense.ts"
import { Day } from "@sth-life/kernel/Day.ts"

const january = Month.make("2026-01")
const february = Month.make("2026-02")
const march = Month.make("2026-03")
const id = (prefix: string, n: number) => `01900000-0000-7000-8000-${prefix}${String(n).padStart(11, "0")}`
const bills = CategoryGroupId.make(id("b", 1))
const living = CategoryGroupId.make(id("b", 2))
const fun = CategoryGroupId.make(id("b", 3))
const rent = CategoryId.make(id("c", 1))
const groceries = CategoryId.make(id("c", 2))
const coffee = CategoryId.make(id("c", 3))
const games = CategoryId.make(id("c", 4))
const acme = PayeeId.make(id("d", 1))
const gig = PayeeId.make(id("d", 2))
const bonus = PayeeId.make(id("d", 3))

const groups = [
  { id: bills, name: "Bills", categories: [{ id: rent, name: "Rent" }] },
  {
    id: living,
    name: "Living",
    categories: [
      { id: groceries, name: "Groceries" },
      { id: coffee, name: "Coffee" }
    ]
  },
  { id: fun, name: "Fun", categories: [{ id: games, name: "Games" }] }
]

const names = new Map([
  [acme, "ACME Corp"],
  [gig, "Gig"]
])

const nameOf = (key: PayeeId) => names.get(key) ?? "bonus"

const income = [
  { month: january, key: acme, amount: dollars(3500) },
  { month: february, key: acme, amount: dollars(3500) },
  { month: february, key: gig, amount: dollars(200) },
  { month: march, key: bonus, amount: dollars(999) }
]

const spending = [
  { month: january, key: groceries, amount: dollars(-400) },
  { month: february, key: groceries, amount: dollars(-350) },
  { month: february, key: groceries, amount: dollars(50) },
  { month: january, key: rent, amount: dollars(-1800) },
  { month: february, key: rent, amount: dollars(-1800) }
]

describe("income vs expense", () => {
  it("income by source, expenses by group and category, net income and the savings ratio for each month", () => {
    const report = incomeExpense([january, february], income, spending, groups, nameOf)

    assert.deepStrictEqual(
      report.income.map((row) => [row.key, row.name, row.months, row.average, row.total]),
      [
        [acme, "ACME Corp", [dollars(3500), dollars(3500)], dollars(3500), dollars(7000)],
        [gig, "Gig", [dollars(0), dollars(200)], dollars(100), dollars(200)]
      ]
    )
    assert.deepStrictEqual(report.incomeTotal.months, [dollars(3500), dollars(3700)])
    assert.deepStrictEqual(
      report.groups.map((group) => [group.key, group.months, group.categories.map((row) => [row.key, row.months])]),
      [
        [bills, [dollars(1800), dollars(1800)], [[rent, [dollars(1800), dollars(1800)]]]],
        [living, [dollars(400), dollars(300)], [[groceries, [dollars(400), dollars(300)]]]]
      ]
    )
    assert.deepStrictEqual(report.expenseTotal.months, [dollars(2200), dollars(2100)])
    assert.deepStrictEqual(report.net.months, [dollars(1300), dollars(1600)])
    assert.deepStrictEqual(report.net.total, dollars(2900))
    assert.deepStrictEqual(report.savingsRatio, [Ratio.make(1300 / 3500), Ratio.make(1600 / 3700)])
    assert.strictEqual(report.periodSavingsRatio, Ratio.make(2900 / 7200))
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

const entry = (payee: string, tag: string, amount: number, date = "2026-10-02") => ({
  date: Day.make(date),
  payee,
  assignment: { _tag: tag },
  amount: dollars(amount)
})

describe("income from the register", () => {
  it("is money into Ready to Assign, by payee and month, leaving out starting balances, transfers and spending", () => {
    assert.deepStrictEqual(
      incomeOf([
        entry("Employer", "ReadyToAssign", 3000),
        entry("Employer", "ReadyToAssign", 2900, "2026-11-01"),
        entry("Starting Balance", "ReadyToAssign", 1000),
        entry("", "Transfer", 500),
        entry("Corner Store", "Category", -40),
        entry("Refund", "ReadyToAssign", -5)
      ]),
      [
        { month: Month.make("2026-10"), key: "Employer", amount: dollars(3000) },
        { month: Month.make("2026-11"), key: "Employer", amount: dollars(2900) }
      ]
    )
  })
})
