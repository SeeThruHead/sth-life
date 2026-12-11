import { describe, expect, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { ExpenseName, ExpenseNotFound, assignedIn, dueDates, isOver, lastPaymentOf } from "./Expense.ts"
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

describe("when an expense is over", () => {
  const landlord = {
    id: ExpenseId.make("01900000-0000-7000-8000-e00000000009"),
    name: ExpenseName.make("Landlord"),
    kind: "debt" as const,
    cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(1) },
    amounts: [{ from: Day.make("2026-01-01"), amount: dollars(245) }] as const,
    startsOn: Day.make("2026-01-01")
  }

  it("a debt's last payment is the one that clears its balance, and it's over once that day has passed", () => {
    const owing = { ...landlord, balance: { amount: dollars(600), asOf: Day.make("2026-10-24") } }

    expect(lastPaymentOf(owing)).toBe("2027-01-01")
    expect(isOver(owing, Day.make("2027-01-01"))).toBe(false)
    expect(isOver(owing, Day.make("2027-01-02"))).toBe(true)
  })

  it("an expense with an end date is over after its last payment before that date, whichever comes first", () => {
    const ending = { ...landlord, endsOn: Day.make("2026-11-15") }

    expect(lastPaymentOf(ending)).toBe("2026-11-01")
    expect(lastPaymentOf({ ...ending, balance: { amount: dollars(600), asOf: Day.make("2026-10-24") } })).toBe(
      "2026-11-01"
    )
    expect(lastPaymentOf({ ...landlord, endsOn: Day.make("2025-12-15") })).toBeNull()
  })

  it("an expense with no balance and no end date never ends, and neither does one whose payments can't clear it", () => {
    expect(lastPaymentOf(landlord)).toBeNull()
    expect(isOver(landlord, Day.make("2040-01-01"))).toBe(false)
    expect(
      lastPaymentOf({
        ...landlord,
        amounts: [{ from: Day.make("2026-01-01"), amount: dollars(1) }],
        balance: { amount: dollars(1_000_000), asOf: Day.make("2026-10-24") }
      })
    ).toBeNull()
  })
})

describe("what an expense assigns to its budget category", () => {
  it("fun money assigned to a category asks for everything due in the month, and expenses with no category ask for nothing", () => {
    const fun = expense({
      name: ExpenseName.make("Fun money"),
      kind: "fun",
      cadence: { _tag: "Biweekly", from: day("2026-10-02") },
      amounts: [{ from: day("2026-01-01"), amount: dollars(100) }],
      categoryId: "c-discretionary"
    })

    expect(assignedIn([fun, expense({})], day("2026-10-01"))).toEqual([
      { categoryId: "c-discretionary", name: "Fun money", thisMonth: dollars(300) }
    ])
    expect(assignedIn([fun], day("2026-11-01"))).toEqual([
      { categoryId: "c-discretionary", name: "Fun money", thisMonth: dollars(200) }
    ])
  })

  it("two expenses in one category ask for their total, and one that has ended asks for nothing", () => {
    const shared = { categoryId: "c-fun" }

    const both = [
      expense({ ...shared, name: ExpenseName.make("Games") }),
      expense({
        ...shared,
        name: ExpenseName.make("Dinners"),
        amounts: [{ from: day("2026-01-01"), amount: dollars(20) }]
      }),
      expense({ categoryId: "c-old", endsOn: day("2026-09-30") })
    ]

    expect(assignedIn(both, day("2026-10-01"))).toEqual([
      { categoryId: "c-fun", name: "Games", thisMonth: dollars(70) },
      { categoryId: "c-old", name: "Gym", thisMonth: dollars(0) }
    ])
  })
})
