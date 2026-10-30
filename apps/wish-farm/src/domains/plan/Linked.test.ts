import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, IncomeId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { ExpenseName } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import { DayOfMonth, IncomeName } from "./Income.ts"
import type { Income } from "./Income.ts"
import { mergeExpense, mergeIncome } from "./Linked.ts"

const day = Day.make
const today = day("2026-10-25")
const incomeId = IncomeId.make("01900000-0000-7000-8000-b00000000001")
const expenseId = ExpenseId.make("01900000-0000-7000-8000-e00000000001")

const linkedPay = {
  budgetId: "s-pay",
  name: IncomeName.make("Income Employer"),
  cadence: { _tag: "SemiMonthly" as const },
  amount: dollars(7312.73),
  next: day("2026-11-15")
}

const linkedCar = {
  budgetId: "s-car",
  name: ExpenseName.make("Car Loan Payment - 1st"),
  cadence: { _tag: "Biweekly" as const, from: day("2026-11-05") },
  amount: dollars(226.07),
  categoryIds: ["c-car"]
}

describe("budget entries merged into the plan", () => {
  it("a new income starts today at its amount, lands on the day and remembers its budget entry and next payday", () => {
    expect(mergeIncome(undefined, linkedPay, today, incomeId)).toEqual({
      id: incomeId,
      name: "Income Employer",
      cadence: { _tag: "SemiMonthly" },
      landing: "onTheDay",
      amounts: [{ from: today, amount: dollars(7312.73) }],
      startsOn: today,
      budgetId: "s-pay",
      nextPay: day("2026-11-15")
    })
  })

  it("a known income keeps its id, start and history and takes the budget's next payday; a new amount applies from today, the same one changes nothing", () => {
    const known: Income = {
      id: incomeId,
      name: IncomeName.make("Employer pay"),
      cadence: { _tag: "SemiMonthly" },
      landing: "dayBefore",
      amounts: [{ from: day("2026-01-01"), amount: dollars(6700.36) }],
      startsOn: day("2026-01-01"),
      endsOn: day("2027-12-31"),
      budgetId: "s-pay",
      nextPay: day("2026-10-31")
    }

    expect(mergeIncome(known, linkedPay, today, IncomeId.make("01900000-0000-7000-8000-b00000000009"))).toEqual({
      ...known,
      name: "Income Employer",
      nextPay: day("2026-11-15"),
      amounts: [
        { from: day("2026-01-01"), amount: dollars(6700.36) },
        { from: today, amount: dollars(7312.73) }
      ]
    })
    expect(
      mergeIncome(
        { ...known, amounts: [{ from: day("2026-01-01"), amount: dollars(7312.73) }] },
        linkedPay,
        today,
        incomeId
      ).amounts
    ).toEqual([{ from: day("2026-01-01"), amount: dollars(7312.73) }])
  })

  it("a known expense keeps its id, kind, debt balance and end date; a new one is a bill", () => {
    const known: Expense = {
      id: expenseId,
      name: ExpenseName.make("Car loan"),
      kind: "debt",
      cadence: { _tag: "Monthly", day: DayOfMonth.make(1) },
      amounts: [{ from: day("2026-01-01"), amount: dollars(451.78) }],
      startsOn: day("2026-01-01"),
      endsOn: day("2028-01-01"),
      balance: { amount: dollars(12749), asOf: day("2026-10-23") },
      budgetId: "s-car"
    }

    expect(mergeExpense(known, linkedCar, today, expenseId)).toEqual({
      ...known,
      name: "Car Loan Payment - 1st",
      cadence: { _tag: "Biweekly", from: day("2026-11-05") },
      fundedFrom: ["c-car"],
      amounts: [
        { from: day("2026-01-01"), amount: dollars(451.78) },
        { from: today, amount: dollars(226.07) }
      ]
    })
    expect(mergeExpense(undefined, linkedCar, today, expenseId)).toEqual({
      id: expenseId,
      name: "Car Loan Payment - 1st",
      kind: "bill",
      cadence: { _tag: "Biweekly", from: day("2026-11-05") },
      amounts: [{ from: today, amount: dollars(226.07) }],
      startsOn: today,
      budgetId: "s-car",
      fundedFrom: ["c-car"]
    })
  })
})
