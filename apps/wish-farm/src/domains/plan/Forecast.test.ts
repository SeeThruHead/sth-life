import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { ExpenseName } from "./Expense.ts"
import { DayOfMonth } from "./Income.ts"
import { forecastView } from "./Forecast.ts"
import { Priority, WishName } from "./Wish.ts"

const day = Day.make
const loan = {
  id: ExpenseId.make("01900000-0000-7000-8000-e00000000001"),
  name: ExpenseName.make("Loan"),
  kind: "debt" as const,
  cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(100) }] as const,
  startsOn: day("2026-01-01"),
  balance: { amount: dollars(150), asOf: day("2026-10-23") }
}
const gym = {
  id: ExpenseId.make("01900000-0000-7000-8000-e00000000002"),
  name: ExpenseName.make("Gym"),
  kind: "bill" as const,
  cadence: loan.cadence,
  amounts: loan.amounts,
  startsOn: loan.startsOn
}

describe("the forecast view", () => {
  it("lists funded wishes with their day, the ones still waiting, and the expenses that end; with no income, every bill to come is held back first", () => {
    const small = {
      id: WishId.make("01900000-0000-7000-8000-a00000000001"),
      name: WishName.make("Book"),
      cost: { _tag: "Fixed" as const, amount: dollars(20) },
      priority: Priority.make(1),
      after: []
    }
    const big = {
      ...small,
      id: WishId.make("01900000-0000-7000-8000-a00000000002"),
      name: WishName.make("Car"),
      cost: { _tag: "Fixed" as const, amount: dollars(90000) },
      priority: Priority.make(2)
    }

    const view = forecastView(
      {
        schedule: null,
        cash: { cash: dollars(500), floor: dollars(0), countedOn: day("2026-10-23") },
        lumpSums: [],
        incomes: [],
        expenses: [loan, gym],
        wishes: [small, big]
      },
      day("2026-10-23"),
      day("2027-01-31")
    )

    expect(view.funded).toEqual([{ wishId: small.id, name: small.name, day: day("2026-10-23") }])
    expect(view.waiting).toEqual([{ wishId: big.id, name: big.name }])
    expect(view.ended).toEqual([{ expenseId: loan.id, name: loan.name, day: day("2026-12-01") }])
    expect(view.cash).toBe(0)
  })

  it("with nothing saved, nothing happens", () => {
    const view = forecastView(
      { schedule: null, cash: null, lumpSums: [], incomes: [], expenses: [], wishes: [] },
      day("2026-10-23"),
      day("2026-12-31")
    )

    expect(view.ledger).toEqual([])
    expect(view.cash).toBe(0)
  })
})
