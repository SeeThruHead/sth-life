import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, IncomeId, WishId } from "../../kernel/Ids.ts"
import { dollars, signedDollars } from "../../kernel/Money.ts"
import { ExpenseName } from "./Expense.ts"
import { DayOfMonth, IncomeName } from "./Income.ts"
import { currentWish, forecastView, fundingOf } from "./Forecast.ts"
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

const wish = (
  index: number,
  name: string,
  cost:
    | { readonly _tag: "Fixed"; readonly amount: ReturnType<typeof dollars> }
    | { readonly _tag: "PaysOff"; readonly expenseId: ExpenseId }
) => ({
  id: WishId.make(`01900000-0000-7000-8000-a0000000000${index}`),
  name: WishName.make(name),
  cost,
  priority: Priority.make(index),
  after: []
})

describe("the forecast view", () => {
  it("with no income coming, only the next month's bills are held back, the rest of the cash goes to wishes in order, and each wish still waiting says what it needs", () => {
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
        cash: { cash: signedDollars(500), floor: dollars(0), countedOn: day("2026-10-23") },
        lumpSums: [],
        incomes: [],
        expenses: [loan, gym],
        wishes: [small, big]
      },
      day("2026-10-23"),
      day("2027-01-31")
    )

    expect(view.projected).toBe(false)
    expect(view.until).toBe("2026-11-23")
    expect(view.funded).toEqual([{ wishId: small.id, name: small.name, day: day("2026-10-23") }])
    expect(view.waiting).toEqual([{ wishId: big.id, name: big.name, left: dollars(89720) }])
    expect(view.ended).toEqual([])
    expect(view.cash).toBe(0)
  })

  it("money already in a bill's YNAB category pays that bill, so cash isn't held back for it", () => {
    const car = wish(2, "Car", { _tag: "Fixed", amount: dollars(90000) })

    const view = (held: ReadonlyArray<{ readonly categoryId: string; readonly amount: ReturnType<typeof dollars> }>) =>
      forecastView(
        {
          schedule: null,
          cash: { cash: signedDollars(500), floor: dollars(0), countedOn: day("2026-10-23"), held },
          lumpSums: [],
          incomes: [],
          expenses: [loan, { ...gym, fundedFrom: ["c-gym"] }],
          wishes: [car]
        },
        day("2026-10-23"),
        day("2027-01-31")
      )

    expect(view([]).waiting).toEqual([{ wishId: car.id, name: car.name, left: dollars(90000 - 300) }])
    expect(view([{ categoryId: "c-gym", amount: dollars(300) }]).waiting).toEqual([
      { wishId: car.id, name: car.name, left: dollars(90000 - 400) }
    ])
  })

  it("with income coming, the plan is projected to the end, holding back every bill it can't cover from pay", () => {
    const pay = {
      id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
      name: IncomeName.make("Pay"),
      cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(15) },
      landing: "onTheDay" as const,
      amounts: [{ from: day("2026-01-01"), amount: dollars(1000) }] as const,
      startsOn: day("2026-01-01")
    }

    const car = wish(2, "Car", { _tag: "Fixed", amount: dollars(90000) })

    const view = forecastView(
      {
        schedule: null,
        cash: { cash: signedDollars(500), floor: dollars(0), countedOn: day("2026-10-23") },
        lumpSums: [],
        incomes: [pay],
        expenses: [loan, gym],
        wishes: [car]
      },
      day("2026-10-23"),
      day("2027-01-31")
    )

    expect(view.projected).toBe(true)
    expect(view.until).toBe("2027-01-31")
    expect(view.ended).toEqual([{ expenseId: loan.id, name: loan.name, day: day("2026-12-01") }])
    expect(view.waiting).toEqual([{ wishId: car.id, name: car.name, left: dollars(90000 - 500 - 3000 + 450) }])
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

  it("each wish's cost and the day it is funded: a pay-off costs its debt's balance, and has no known cost without one", () => {
    const funding = fundingOf(
      {
        schedule: null,
        cash: { cash: signedDollars(20000), floor: dollars(0), countedOn: day("2026-10-23") },
        lumpSums: [],
        incomes: [],
        expenses: [loan, gym],
        wishes: [
          wish(1, "Book", { _tag: "Fixed", amount: dollars(20) }),
          wish(2, "Loan gone", { _tag: "PaysOff", expenseId: loan.id }),
          wish(3, "Gym gone", { _tag: "PaysOff", expenseId: gym.id }),
          wish(4, "Lost", { _tag: "PaysOff", expenseId: ExpenseId.make("01900000-0000-7000-8000-e00000000099") }),
          wish(5, "Car", { _tag: "Fixed", amount: dollars(900000) })
        ]
      },
      day("2026-10-23")
    )

    expect(funding.map((each) => [each.name, each.cost])).toEqual([
      ["Book", dollars(20)],
      ["Loan gone", dollars(150)],
      ["Gym gone", null],
      ["Lost", null],
      ["Car", dollars(900000)]
    ])
    expect(funding[0]?.fundedOn).toBe("2026-10-23")
    expect(funding[4]?.fundedOn).toBeNull()
  })

  it("a wish bought early from another category puts its money back there; one bought from its own savings doesn't", () => {
    const bought = (categoryId: string, own: boolean) => ({
      on: day("2026-10-20"),
      amount: dollars(30),
      categoryId,
      categoryName: "Discretionary",
      own,
      lineIds: ["t1"]
    })

    const funding = fundingOf(
      {
        schedule: null,
        cash: null,
        lumpSums: [],
        incomes: [],
        expenses: [],
        wishes: [
          { ...wish(1, "Book", { _tag: "Fixed", amount: dollars(20) }), bought: bought("c-fun", false) },
          { ...wish(2, "Pen", { _tag: "Fixed", amount: dollars(5) }), bought: bought("c-pen", true) },
          wish(3, "Car", { _tag: "Fixed", amount: dollars(900) })
        ]
      },
      day("2026-10-23")
    )

    expect(funding.map((each) => [each.name, each.cost, each.paidFrom])).toEqual([
      ["Book", dollars(30), "c-fun"],
      ["Pen", dollars(30), null],
      ["Car", dollars(900), null]
    ])
  })

  it("the wish being funded now is the first of its kind, in plan order, that has started and isn't saved up yet", () => {
    const today = day("2026-10-28")

    const full = {
      ...wish(1, "Book", { _tag: "Fixed", amount: dollars(20) }),
      saved: { amount: dollars(20), asOf: today }
    }

    const later = {
      ...wish(2, "FHSA 2027", { _tag: "Fixed", amount: dollars(8000) }),
      kind: "saving" as const,
      startsOn: day("2027-01-01")
    }

    const fhsa = { ...wish(3, "FHSA 2026", { _tag: "Fixed", amount: dollars(16000) }), kind: "saving" as const }
    const loanGone = wish(4, "Loan gone", { _tag: "PaysOff", expenseId: gym.id })
    const pen = wish(5, "Pen", { _tag: "Fixed", amount: dollars(5) })
    const planned = { wishes: [full, later, loanGone, fhsa, pen], expenses: [loan, gym] }

    expect([currentWish(planned, "treat", today)?.name, currentWish(planned, "saving", today)?.name]).toEqual([
      "Pen",
      "FHSA 2026"
    ])
    expect(currentWish({ wishes: [full], expenses: [] }, "treat", today)).toBeUndefined()
  })
})
