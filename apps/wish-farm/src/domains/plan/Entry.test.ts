import { describe, expect, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { DayInput, choiceOf, dateOf, expenseOf, incomeCadenceOf } from "./Entry.ts"
import { ExpenseNameInput } from "./Expense.ts"
import { IncomeNameInput } from "./Income.ts"
import { WishNameInput } from "./Wish.ts"

const day = Day.make
const today = day("2026-10-24")

describe("what a person picks for an income or expense", () => {
  it("a date typed or picked is a day; anything else asks for a date", () => {
    expect(Schema.decodeOption(DayInput)(" 2026-11-09 ")).toEqual(Option.some("2026-11-09"))
    expect(Form.messages(DayInput, "")).toEqual(["Pick a date"])
    expect(Form.messages(DayInput, "Nov 9")).toEqual(["Pick a date"])
  })

  it("each income choice and its date make the income's cadence, and back again", () => {
    const choices = ["twiceAMonth", "weekly", "everyOtherWeek", "monthly", "yearly", "once"] as const
    const cadences = choices.map((choice) => incomeCadenceOf(choice, day("2026-10-30")))

    expect(cadences).toEqual([
      { _tag: "SemiMonthly" },
      { _tag: "Weekly", from: "2026-10-30" },
      { _tag: "Biweekly", from: "2026-10-30" },
      { _tag: "Monthly", day: 30 },
      { _tag: "Yearly", month: 10, day: 30 },
      { _tag: "Once", day: "2026-10-30" }
    ])
    expect(cadences.map(choiceOf)).toEqual(choices)
    expect(cadences.map((cadence) => dateOf(cadence, today))).toEqual([
      "2026-10-24",
      "2026-10-30",
      "2026-10-30",
      "2026-10-30",
      "2026-10-30",
      "2026-10-30"
    ])
  })

  it("each expense choice makes its cadence; a yearly cost spread over the year is a twelfth each month", () => {
    const on = day("2026-12-04")

    expect(expenseOf("monthly", on, dollars(1149.14))).toEqual({
      cadence: { _tag: "Monthly", day: 4 },
      amount: dollars(1149.14)
    })
    expect(expenseOf("everyOtherWeek", on, dollars(226.07))).toEqual({
      cadence: { _tag: "Biweekly", from: on },
      amount: dollars(226.07)
    })
    expect(expenseOf("yearly", on, dollars(1000))).toEqual({
      cadence: { _tag: "Yearly", month: 12, day: 4 },
      amount: dollars(1000)
    })
    expect(expenseOf("spreadYearly", on, dollars(1000))).toEqual({
      cadence: { _tag: "Monthly", day: 4 },
      amount: dollars(83.33)
    })
    expect(expenseOf("once", on, dollars(400))).toEqual({ cadence: { _tag: "Once", day: on }, amount: dollars(400) })
  })

  it("names typed by a person are trimmed and checked", () => {
    expect(Schema.decodeOption(IncomeNameInput)(" Gig ")).toEqual(Option.some("Gig"))
    expect(Form.messages(ExpenseNameInput, "  ")).toEqual(["Name the expense"])
    expect(Form.messages(WishNameInput, "")).toEqual(["Name the wish"])
  })
})
