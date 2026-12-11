import { describe, expect, it } from "vitest"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { DayOfMonth, IncomeName } from "../../../domains/plan/Income.ts"
import { IncomeId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import * as Sample from "../../sample/sample.ts"
import { cadenceText, categoryChoices, propsFrom } from "./props.ts"
import { initial } from "./update.ts"

const today = Day.make("2026-10-24")

describe("setup rows", () => {
  it("each schedule reads in plain words", () => {
    expect(
      [
        { _tag: "SemiMonthly" as const },
        { _tag: "Weekly" as const, from: Day.make("2026-10-30") },
        { _tag: "Biweekly" as const, from: Day.make("2026-10-30") },
        { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
        { _tag: "Monthly" as const, day: DayOfMonth.make(2) },
        { _tag: "Monthly" as const, day: DayOfMonth.make(3) },
        { _tag: "Monthly" as const, day: DayOfMonth.make(11) },
        { _tag: "Monthly" as const, day: DayOfMonth.make(22) },
        { _tag: "Yearly" as const, month: 11, day: DayOfMonth.make(8) },
        { _tag: "Once" as const, day: Day.make("2027-03-15") }
      ].map((cadence) => cadenceText(cadence, today))
    ).toEqual([
      "twice a month",
      "every week from Fri 30 Oct",
      "every 2 weeks from Fri 30 Oct",
      "monthly on the 1st",
      "monthly on the 2nd",
      "monthly on the 3rd",
      "monthly on the 11th",
      "monthly on the 22nd",
      "yearly on 8 Nov",
      "once, Mon 15 Mar 2027"
    ])
  })

  it("income, expenses and wishes become rows saying what they cost and when, marked when they come from the budget", () => {
    const plan = {
      ...Sample.plan,
      incomes: [
        {
          id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
          name: IncomeName.make("Employer"),
          cadence: { _tag: "SemiMonthly" as const },
          landing: "dayBefore" as const,
          amounts: [{ from: today, amount: dollars(7312.73) }] as const,
          startsOn: today,
          budgetId: "s-pay"
        },
        {
          id: IncomeId.make("01900000-0000-7000-8000-b00000000002"),
          name: IncomeName.make("Tips"),
          cadence: { _tag: "Weekly" as const, from: Day.make("2026-10-30") },
          landing: "onTheDay" as const,
          amounts: [{ from: today, amount: dollars(600) }] as const,
          startsOn: today,
          estimate: true
        }
      ]
    }

    const props = propsFrom(plan, initial)

    expect(props.incomes).toEqual([
      {
        id: "01900000-0000-7000-8000-b00000000001",
        label: "Employer",
        detail: "$7,312.73 twice a month, the day before",
        linked: true
      },
      {
        id: "01900000-0000-7000-8000-b00000000002",
        label: "Tips",
        detail: "About $600 every week from Fri 30 Oct",
        linked: false
      }
    ])
    expect(props.expenses.find((row) => row.label === "Car")).toMatchObject({
      detail: "$229 every 2 weeks from Fri 30 Oct, $12,749 left",
      linked: false
    })
    expect(props.expenses.find((row) => row.label === "Gym")?.detail).toBe(
      "$329 monthly on the 15th, until Thu 15 Jul 2027"
    )
    expect(props.wishes.map((row) => row.detail).slice(2, 5)).toEqual([
      "$11,000 by Thu 31 Dec",
      "Pays off Consumer proposal",
      "Pays off Car"
    ])
    expect(props.cash).toBe("$3,000 on hand, never below $1,000")
    expect(propsFrom(Sample.emptyPlan, initial).cash).toBe("Not counted yet")
    expect(props.debts).toEqual([
      { id: "01900000-0000-7000-8000-e00000000003", label: "Car" },
      { id: "01900000-0000-7000-8000-e00000000004", label: "Consumer proposal" }
    ])
  })

  it("an income that lands on the day says nothing more; a pay-off wish whose debt is gone still reads", () => {
    const income = {
      id: IncomeId.make("01900000-0000-7000-8000-b00000000002"),
      name: IncomeName.make("Gig"),
      cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(9) },
      landing: "onTheDay" as const,
      amounts: [{ from: today, amount: dollars(192.34) }] as const,
      startsOn: today
    }

    const props = propsFrom({ ...Sample.plan, incomes: [income], expenses: [] }, initial)

    expect(props.incomes[0]?.detail).toBe("$192.34 monthly on the 9th")
    expect(props.wishes[3]?.detail).toBe("Pays off a debt")
  })

  it("the YNAB category choice lists the budget's categories, keeps a link YNAB didn't list, and is hidden for a YNAB expense or when there is nothing to choose", () => {
    const editor = {
      _tag: "Expense" as const,
      id: null,
      choice: "monthly" as const,
      kind: "fun" as const,
      linked: false,
      categoryId: "",
      categories: [{ categoryId: "c-fun", name: "Discretionary" }],
      texts: {
        cash: Form.blank,
        floor: Form.blank,
        name: Form.blank,
        amount: Form.blank,
        on: Form.blank,
        balance: Form.blank,
        cost: Form.blank,
        deadline: Form.blank,
        starts: Form.blank
      }
    }

    expect(categoryChoices(editor)).toEqual([
      { value: "", label: "Not linked" },
      { value: "c-fun", label: "Discretionary" }
    ])
    expect(categoryChoices({ ...editor, categoryId: "c-fun" })).toHaveLength(2)
    expect(categoryChoices({ ...editor, categoryId: "c-old", categories: [] })).toEqual([
      { value: "", label: "Not linked" },
      { value: "c-old", label: "The category it's linked to now" }
    ])
    expect(categoryChoices({ ...editor, categories: [] })).toEqual([])
    expect(categoryChoices({ ...editor, linked: true })).toEqual([])
  })
})
