import { assert, describe, it } from "@effect/vitest"
import { AccountId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { Ratio } from "../../kernel/Ratio.ts"
import { netWorth } from "./NetWorth.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-a00000000001")
const loan = AccountId.make("01900000-0000-7000-8000-a00000000002")
const january = Month.make("2026-01")
const february = Month.make("2026-02")
const march = Month.make("2026-03")

const balance = (accountId: AccountId, month: Month, working: number) => ({
  accountId,
  month,
  cleared: dollars(working),
  working: dollars(working)
})

describe("net worth", () => {
  it("each month adds up assets and debts from every account's latest balance, with the change since the month before", () => {
    const balances = [
      balance(chequing, january, 1000),
      balance(loan, january, -4000),
      balance(chequing, march, 2500),
      balance(loan, february, -3500)
    ]

    assert.deepStrictEqual(netWorth(balances, [january, february, march]), [
      {
        month: january,
        assets: dollars(1000),
        debts: dollars(4000),
        net: dollars(-3000),
        debtRatio: Ratio.make(4),
        change: dollars(-3000)
      },
      {
        month: february,
        assets: dollars(1000),
        debts: dollars(3500),
        net: dollars(-2500),
        debtRatio: Ratio.make(3.5),
        change: dollars(500)
      },
      {
        month: march,
        assets: dollars(2500),
        debts: dollars(3500),
        net: dollars(-1000),
        debtRatio: Ratio.make(1.4),
        change: dollars(1500)
      }
    ])
  })

  it("with no assets there is no debt ratio, and a month before any balance is empty", () => {
    assert.deepStrictEqual(netWorth([balance(loan, february, -100)], [january, february]), [
      {
        month: january,
        assets: milliunits(0),
        debts: milliunits(0),
        net: milliunits(0),
        debtRatio: null,
        change: milliunits(0)
      },
      {
        month: february,
        assets: milliunits(0),
        debts: dollars(100),
        net: dollars(-100),
        debtRatio: null,
        change: dollars(-100)
      }
    ])
  })
})
