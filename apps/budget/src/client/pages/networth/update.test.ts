import { describe, expect, it } from "vitest"
import { AccountId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import { Month } from "../../../kernel/Month.ts"
import { netWorth } from "../../../domains/transactions/NetWorth.ts"
import { netWorthFrom, netWorthProps } from "./props.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, initial, update } from "./update.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-a00000000001")
const loan = AccountId.make("01900000-0000-7000-8000-a00000000002")

const months = netWorth(
  [
    { accountId: chequing, month: Month.make("2026-01"), cleared: dollars(1000), working: dollars(1000) },
    { accountId: loan, month: Month.make("2026-01"), cleared: dollars(-4000), working: dollars(-4000) },
    { accountId: chequing, month: Month.make("2026-02"), cleared: dollars(6000), working: dollars(6000) }
  ],
  [Month.make("2026-01"), Month.make("2026-02")]
)

describe("net worth page", () => {
  it("shows the latest month until another is chosen, and flips debts below the axis", () => {
    const latest = netWorthProps(months, initial)
    expect(latest.header).toEqual({
      month: "February 2026",
      assets: "$6,000.00",
      debts: "$4,000.00",
      ratio: "67%",
      net: { text: "$2,000.00", negative: false },
      change: { text: "+$5,000.00", negative: false }
    })
    expect(latest.months.map((month) => [month.label, month.year, month.name, month.selected])).toEqual([
      ["Jan", "2026", "Jan 2026", false],
      ["Feb", "", "Feb 2026", true]
    ])

    const january = netWorthProps(months, update(initial, Message.Selected({ index: 0 })).model)
    expect(january.header.net).toEqual({ text: "-$3,000.00", negative: true })
    expect(january.header.change).toEqual({ text: "-$3,000.00", negative: true })
    expect(netWorthProps(months, { selected: 9, flipped: false }).header.month).toBe("February 2026")

    const flipped = update(initial, Message.Flipped()).model
    expect(netWorthProps(months, flipped).flipped).toBe(true)
    expect(update(flipped, Message.Flipped()).model.flipped).toBe(false)
  })

  it("no assets has no ratio, and a month with no change shows none", () => {
    const empty = netWorth([], [Month.make("2026-01")])
    expect(netWorthProps(empty, initial).header.ratio).toBe("–")
    expect(netWorthProps(empty, initial).header.change).toEqual({ text: "$0.00", negative: false })
    expect(netWorthProps([], initial).header.month).toBe("")
  })
})

describe("net worth from the budget", () => {
  it("runs from the first month to today's, adding assets and taking away debts", () => {
    const cash = AccountId.make("01900000-0000-7000-8000-a00000000011")
    const visa = AccountId.make("01900000-0000-7000-8000-a00000000012")

    const fromBudget = netWorthFrom({
      firstMonth: Month.make("2026-09"),
      today: Day.make("2026-10-24"),
      balances: [
        { accountId: cash, month: Month.make("2026-09"), cleared: dollars(1000), working: dollars(1000) },
        { accountId: visa, month: Month.make("2026-10"), cleared: dollars(-300), working: dollars(-300) }
      ]
    })

    expect(fromBudget.map((month) => [month.month, month.assets, month.debts, month.net])).toEqual([
      ["2026-09", dollars(1000), dollars(0), dollars(1000)],
      ["2026-10", dollars(1000), dollars(300), dollars(700)]
    ])
  })
})
