import { assert, describe, it } from "@effect/vitest"
import { Option } from "effect"
import { AccountId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { balanceSeries, changeAt, combined, owed, trend, valueAt } from "./Balances.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-a00000000001")
const savings = AccountId.make("01900000-0000-7000-8000-a00000000002")
const months = ["2026-01", "2026-02", "2026-03"].map((text) => Month.make(text))

const row = (accountId: AccountId, month: string, working: number) => ({
  accountId,
  month: Month.make(month),
  cleared: dollars(working),
  working: dollars(working)
})

const accounts = [
  { id: chequing, name: "Chequing" },
  { id: savings, name: "Savings" }
]

const balancesOf = (values: ReadonlyArray<number>) => ({
  name: "Visa",
  values: values.map((value) => milliunits(value))
})

describe("balance over time", () => {
  it("each account's balance at the end of every month carries until it changes, and accounts combine into one line", () => {
    const series = balanceSeries(
      [row(chequing, "2026-01", 100), row(chequing, "2026-03", 300), row(savings, "2026-02", 50)],
      months,
      accounts
    )

    assert.deepStrictEqual(
      series.map((line) => [line.name, line.values]),
      [
        ["Chequing", [dollars(100), dollars(100), dollars(300)]],
        ["Savings", [milliunits(0), dollars(50), dollars(50)]]
      ]
    )
    assert.deepStrictEqual(combined(series, "Chequing and Savings").values, [dollars(100), dollars(150), dollars(350)])
    assert.deepStrictEqual(combined([], "None").values, [])
  })

  it("the trend is the straight line that fits best, and one point or none is its own trend", () => {
    assert.deepStrictEqual(trend([0, 10, 20]), [0, 10, 20])
    assert.deepStrictEqual(trend([0, 30, 0, 30]), [6, 12, 18, 24])
    assert.deepStrictEqual(trend([5]), [5])
    assert.deepStrictEqual(trend([]), [])
  })

  it("an account is owed when its latest balance is below zero, and one with no months is not", () => {
    assert.isTrue(owed(balancesOf([500, -200])))
    assert.isFalse(owed(balancesOf([-500, 0])))
    assert.isFalse(owed(balancesOf([])))
  })

  it("a month reads its balance and the change from the month before, the first month has no change, and a month past the end reads zero", () => {
    const visa = balancesOf([-300, -200, -450])
    assert.deepStrictEqual(
      [valueAt(visa, 1), changeAt(visa, 1), changeAt(visa, 2)],
      [milliunits(-200), Option.some(milliunits(100)), Option.some(milliunits(-250))]
    )
    assert.deepStrictEqual([changeAt(visa, 0), valueAt(visa, 5)], [Option.none(), milliunits(0)])
  })
})
