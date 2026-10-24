import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { PayoffTaken, Priority, WishName, WishNotFound, payoffTaken } from "./Wish.ts"

describe("wishes", () => {
  it("a wish has a short trimmed name and a priority from 1", () => {
    expect(Form.messages(WishName, "")).toEqual(["Name the wish"])
    expect(Form.messages(WishName, " Tablet")).toEqual(["Remove the spaces at the start and end"])
    expect(Schema.is(Priority)(0)).toBe(false)
    expect(Schema.is(Priority)(1)).toBe(true)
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
})
