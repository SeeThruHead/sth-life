import { Option } from "effect"
import { describe, expect, it } from "vitest"
import { AccountId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import { Month } from "../../../kernel/Month.ts"
import { balanceSeries } from "../../../domains/transactions/Balances.ts"
import { balanceProps, reportSeries } from "./props.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, initial, update } from "./update.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-a00000000001")
const savings = AccountId.make("01900000-0000-7000-8000-a00000000002")
const months = [Month.make("2026-01"), Month.make("2026-02")]

const row = (accountId: AccountId, month: Month, working: number) => ({
  accountId,
  month,
  cleared: dollars(working),
  working: dollars(working)
})

const series = balanceSeries(
  [row(chequing, months[0] ?? Month.make("2026-01"), 100), row(savings, Month.make("2026-02"), 300)],
  months,
  [
    { id: chequing, name: "Chequing" },
    { id: savings, name: "Savings" }
  ]
)

const run = (messages: ReadonlyArray<Message>) =>
  messages.reduce((model, message) => update(model, message).model, initial)

describe("balance over time page", () => {
  it("every account is a line at first, with its latest balance, the months it covers, and the options off", () => {
    const shown = balanceProps(series, months, initial)
    expect(shown.lines.map((line) => [line.name, line.value, line.dashed])).toEqual([
      ["Chequing", "$100.00", false],
      ["Savings", "$300.00", false]
    ])
    expect(shown.accounts.map((account) => [account.name, account.shown])).toEqual([
      ["Chequing", true],
      ["Savings", true]
    ])
    expect(shown.options.map((option) => [option.name, option.on])).toEqual([
      ["Combine", false],
      ["Steps", false],
      ["Trend", false]
    ])
    expect([shown.header, shown.marker]).toEqual([
      {
        month: "February 2026",
        total: { text: "$400.00", negative: false },
        change: Option.some({ text: "+$300.00", negative: false })
      },
      Option.some(540)
    ])
    expect(shown.months.map((month) => [month.label, month.year, month.selected])).toEqual([
      ["Jan", "2026", false],
      ["Feb", "", true]
    ])
    expect(shown.select(0)).toEqual(Message.Selected({ index: 0 }))
    expect(shown.accounts.map((account) => account.colour)).toEqual(["#6f9a6b", "#5b86b5"])
    expect(shown.lines.map((line) => line.colour)).toEqual(["#6f9a6b", "#5b86b5"])
    expect(shown.lines[0]?.path.startsWith("M 180")).toBe(true)
  })

  it("hiding an account drops its line, combining sums the rest, steps square the lines, and the trend is dashed", () => {
    expect(
      balanceProps(series, months, run([Message.ToggledAccount({ key: savings })])).lines.map((line) => line.name)
    ).toEqual(["Chequing"])
    expect(run([Message.ToggledAccount({ key: savings }), Message.ToggledAccount({ key: savings })]).hidden).toEqual([])

    const both = balanceProps(
      series,
      months,
      run([Message.ToggledOption({ option: "combine" }), Message.ToggledOption({ option: "trend" })])
    )

    expect(both.lines.map((line) => [line.name, line.value, line.dashed])).toEqual([
      ["Combined", "$400.00", false],
      ["Trend", "$400.00", true]
    ])
    expect(balanceProps(series, months, run([Message.ToggledOption({ option: "steps" })])).lines[0]?.path).toContain(
      "H "
    )
    const empty = balanceProps(series, [], initial)
    expect([empty.header.month, empty.marker]).toEqual(["", Option.none()])
    const none = balanceProps(balanceSeries([], [], [{ id: chequing, name: "Chequing" }]), [], initial)
    expect(none.lines.map((line) => line.value)).toEqual(["$0.00"])
  })

  it("picking an earlier month reads every balance and the total at that month", () => {
    const january = balanceProps(series, months, run([Message.Selected({ index: 0 })]))
    expect(january.lines.map((line) => [line.name, line.value])).toEqual([
      ["Chequing", "$100.00"],
      ["Savings", "$0.00"]
    ])
    expect([january.header, january.marker]).toEqual([
      {
        month: "January 2026",
        total: { text: "$100.00", negative: false },
        change: Option.none()
      },
      Option.some(180)
    ])
    expect(january.months.map((month) => month.selected)).toEqual([true, false])
  })
})

const visa = AccountId.make("01900000-0000-7000-8000-a00000000003")

describe("balance colours", () => {
  it("accounts owed take the warm colours and the rest the cool ones, in the order the accounts come", () => {
    const mixed = balanceSeries(
      [
        row(chequing, Month.make("2026-01"), 100),
        row(visa, Month.make("2026-01"), -50),
        row(savings, Month.make("2026-01"), 300)
      ],
      months,
      [
        { id: chequing, name: "Chequing" },
        { id: visa, name: "Visa" },
        { id: savings, name: "Savings" }
      ]
    )

    expect(balanceProps(mixed, months, initial).accounts.map((account) => [account.name, account.colour])).toEqual([
      ["Chequing", "#6f9a6b"],
      ["Visa", "#c46a4f"],
      ["Savings", "#5b86b5"]
    ])
  })
})

describe("balances from the budget", () => {
  it("runs from the first month to today's, one line per open account, carrying each balance forward", () => {
    const everyday = AccountId.make("01900000-0000-7000-8000-a00000000001")
    const old = AccountId.make("01900000-0000-7000-8000-a00000000002")

    const report = reportSeries({
      firstMonth: Month.make("2026-08"),
      today: Day.make("2026-10-24"),
      accounts: [
        { id: everyday, name: "Chequing", closed: false },
        { id: old, name: "Old", closed: true }
      ],
      balances: [
        { accountId: everyday, month: Month.make("2026-08"), cleared: dollars(100), working: dollars(100) },
        { accountId: everyday, month: Month.make("2026-10"), cleared: dollars(40), working: dollars(60) }
      ]
    })

    expect(report.months).toEqual(["2026-08", "2026-09", "2026-10"])
    expect(report.series).toEqual([
      { key: everyday, name: "Chequing", values: [dollars(100), dollars(100), dollars(60)] }
    ])
  })
})
