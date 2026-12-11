import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { PayoffTaken, Priority, WishName, WishNotFound, payoffTaken, priceOf, sinceOf } from "./Wish.ts"

describe("wishes", () => {
  it("a wish has a short trimmed name and a priority from 1", () => {
    expect(Form.messages(WishName, "")).toEqual(["Name the wish"])
    expect(Form.messages(WishName, " Tablet")).toEqual(["Remove the spaces at the start and end"])
    expect(Schema.is(Priority)(0)).toBe(false)
    expect(Schema.is(Priority)(1)).toBe(true)
  })

  it("counts what's saved from the month it started, or the month it was first read from the budget", () => {
    const wish = {
      id: WishId.make("01900000-0000-7000-8000-000000000001"),
      name: WishName.make("Savings 2026"),
      cost: { _tag: "Fixed" as const, amount: dollars(11000) },
      priority: Priority.make(1),
      after: []
    }

    expect(sinceOf({ ...wish, since: Day.make("2026-09-01") })).toBe("2026-09-01")
    expect(sinceOf({ ...wish, saved: { amount: dollars(5), asOf: Day.make("2026-10-24") } })).toBe("2026-10-01")
    expect(sinceOf(wish)).toBeUndefined()
  })

  it("an unknown wish says so in plain words", () => {
    expect(new WishNotFound({ wishId: WishId.make("01900000-0000-7000-8000-000000000009") }).message).toBe(
      "That wish isn't on the list"
    )
  })

  it("a debt is paid off by one wish at most", () => {
    const car = ExpenseId.make("01900000-0000-7000-8000-e00000000001")

    const payoff = {
      id: WishId.make("01900000-0000-7000-8000-a00000000001"),
      name: WishName.make("Pay off the loan"),
      cost: { _tag: "PaysOff" as const, expenseId: car },
      priority: Priority.make(1),
      after: []
    }

    const bike = {
      ...payoff,
      id: WishId.make("01900000-0000-7000-8000-a00000000002"),
      cost: { _tag: "Fixed" as const, amount: dollars(5800) }
    }

    expect(payoffTaken([bike, payoff], { _tag: "PaysOff", expenseId: car })).toBe(true)
    expect(payoffTaken([bike], { _tag: "PaysOff", expenseId: car })).toBe(false)
    expect(payoffTaken([payoff], { _tag: "PaysOff", expenseId: car }, payoff.id)).toBe(false)
    expect(payoffTaken([payoff], { _tag: "Fixed", amount: dollars(1) })).toBe(false)
    expect(new PayoffTaken({ expenseId: car }).message).toBe("Another wish already pays off that debt")
  })

  it("a wish bought early costs what was paid for it, not what it was expected to cost", () => {
    const wish = {
      id: WishId.make("01900000-0000-7000-8000-000000000001"),
      name: WishName.make("Tablet"),
      cost: { _tag: "Fixed" as const, amount: dollars(1200) },
      priority: Priority.make(1),
      after: []
    }

    const bought = {
      on: Day.make("2026-10-20"),
      amount: dollars(1299.99),
      categoryId: "c-fun",
      categoryName: "Discretionary",
      own: false,
      lineIds: ["t1"]
    }

    expect(priceOf(wish, dollars(1200))).toBe(dollars(1200))
    expect(priceOf({ ...wish, bought }, dollars(1200))).toBe(dollars(1299.99))
  })
})
