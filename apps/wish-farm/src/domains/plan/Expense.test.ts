import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { ExpenseName, ExpenseNotFound, dueDates } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import { DayOfMonth } from "./Income.ts"

const day = Day.make

const expense = (overrides: Partial<Expense>): Expense => ({
  id: ExpenseId.make("01900000-0000-7000-8000-000000000001"),
  name: ExpenseName.make("Gym"),
  kind: "bill",
  cadence: { _tag: "Monthly", day: DayOfMonth.make(15) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(50) }],
  startsOn: day("2026-01-01"),
  ...overrides
})

describe("when an expense is due", () => {
  it("a monthly bill is due on its day each month", () => {
    expect(dueDates(expense({}), day("2026-10-01"), day("2026-12-31")).map((due) => due.day)).toEqual([
      "2026-10-15",
      "2026-11-15",
      "2026-12-15"
    ])
  })

  it("a bill cancelled on the 12th is not charged on the 15th", () => {
    const cancelled = expense({ endsOn: day("2026-11-12") })

    expect(dueDates(cancelled, day("2026-10-01"), day("2026-12-31")).map((due) => due.day)).toEqual(["2026-10-15"])
  })

  it("nothing is due before the expense starts", () => {
    expect(dueDates(expense({ startsOn: day("2026-11-20") }), day("2026-10-01"), day("2026-12-31"))).toHaveLength(1)
  })

  it("a new amount applies from its date, and earlier charges keep the old one", () => {
    const raised = expense({
      amounts: [
        { from: day("2026-01-01"), amount: dollars(50) },
        { from: day("2026-11-01"), amount: dollars(60) }
      ]
    })

    expect(dueDates(raised, day("2026-10-01"), day("2026-11-30")).map((due) => due.amount)).toEqual([
      dollars(50),
      dollars(60)
    ])
  })

  it("every two weeks, once a year, and once", () => {
    const biweekly = expense({ cadence: { _tag: "Biweekly", from: day("2026-10-02") } })
    const yearly = expense({ cadence: { _tag: "Yearly", month: 3, day: DayOfMonth.make(1) } })
    const once = expense({ cadence: { _tag: "Once", day: day("2026-12-24") } })

    expect(dueDates(biweekly, day("2026-10-01"), day("2026-10-31")).map((due) => due.day)).toEqual([
      "2026-10-02",
      "2026-10-16",
      "2026-10-30"
    ])
    expect(dueDates(yearly, day("2026-10-01"), day("2028-04-01")).map((due) => due.day)).toEqual([
      "2027-03-01",
      "2028-03-01"
    ])
    expect(dueDates(once, day("2026-10-01"), day("2027-12-31")).map((due) => due.day)).toEqual(["2026-12-24"])
  })

  it("a biweekly expense whose first date is still ahead starts there", () => {
    const later = expense({ cadence: { _tag: "Biweekly", from: day("2026-11-06") } })

    expect(dueDates(later, day("2026-10-01"), day("2026-11-30")).map((due) => due.day)).toEqual([
      "2026-11-06",
      "2026-11-20"
    ])
  })
})

describe("expense errors", () => {
  it("an unknown expense says so in plain words", () => {
    expect(new ExpenseNotFound({ expenseId: ExpenseId.make("01900000-0000-7000-8000-000000000009") }).message).toBe(
      "That expense isn't in the plan"
    )
  })
})
