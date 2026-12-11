import { describe, expect, it } from "vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { DayOfMonth, IncomeName } from "../../../domains/plan/Income.ts"
import { ExpenseName } from "../../../domains/plan/Expense.ts"
import { WishName } from "../../../domains/plan/Wish.ts"
import { ExpenseId, IncomeId, WishId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import * as Sample from "../../sample/sample.ts"
import { requestOf } from "./requests.ts"
import { OutMessage } from "./update.ts"

const joonId = IncomeId.make("01900000-0000-7000-8000-b00000000001")
const today = Sample.plan.today

const plan = {
  ...Sample.plan,
  incomes: [
    {
      id: joonId,
      name: IncomeName.make("Gig"),
      cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(9) },
      landing: "onTheDay" as const,
      amounts: [{ from: today, amount: dollars(192.34) }] as const,
      startsOn: today,
      endsOn: Day.make("2027-12-31"),
      budgetId: "s-gig"
    }
  ]
}

const car = ExpenseId.make("01900000-0000-7000-8000-e00000000003")
const gym = ExpenseId.make("01900000-0000-7000-8000-e00000000002")
const Tablet = WishId.make("01900000-0000-7000-8000-a00000000001")
const monthly9 = { _tag: "Monthly" as const, day: DayOfMonth.make(9) }

describe("setup changes as server requests", () => {
  it("cash, removals, buying and reordering pass straight through", () => {
    expect(requestOf(OutMessage.SaveCash({ cash: dollars(1), floor: dollars(0) }), plan)).toEqual({
      _tag: "CountCash",
      cash: dollars(1),
      floor: dollars(0)
    })
    expect(requestOf(OutMessage.RemoveIncome({ id: joonId }), plan)).toEqual({ _tag: "RemoveIncome", incomeId: joonId })
    expect(requestOf(OutMessage.RemoveExpense({ id: car }), plan)).toEqual({ _tag: "RemoveExpense", expenseId: car })
    expect(requestOf(OutMessage.CloseWish({ id: Tablet, outcome: "dropped" }), plan)).toEqual({
      _tag: "CloseWish",
      wishId: Tablet,
      outcome: "dropped"
    })
    expect(requestOf(OutMessage.ReorderWishes({ order: [Tablet] }), plan)).toEqual({
      _tag: "ReorderWishes",
      order: [Tablet]
    })
  })

  it("a changed income keeps its end date and its budget link; a new one has neither", () => {
    const income = {
      name: IncomeName.make("Gig"),
      cadence: monthly9,
      landing: "onTheDay" as const,
      amount: dollars(200)
    }

    expect(requestOf(OutMessage.SaveIncome({ id: joonId, ...income, average: false }), plan)).toEqual({
      _tag: "ChangeIncome",
      incomeId: joonId,
      ...income,
      endsOn: "2027-12-31",
      budgetId: "s-gig"
    })
    expect(requestOf(OutMessage.SaveIncome({ id: null, ...income, average: false }), plan)).toEqual({
      _tag: "AddIncome",
      ...income
    })
  })

  it("an income whose amount is an average is sent as an estimate, new or changed", () => {
    const tips = {
      name: IncomeName.make("Tips"),
      cadence: { _tag: "Weekly" as const, from: Day.make("2026-10-30") },
      landing: "onTheDay" as const,
      amount: dollars(600)
    }

    expect(requestOf(OutMessage.SaveIncome({ id: null, ...tips, average: true }), plan)).toEqual({
      _tag: "AddIncome",
      ...tips,
      estimate: true
    })
    expect(requestOf(OutMessage.SaveIncome({ id: joonId, ...tips, average: true }), plan)).toMatchObject({
      _tag: "ChangeIncome",
      estimate: true
    })
  })

  it("a changed expense sends a new amount only when it changed, and a balance dated today only when it changed", () => {
    const carSaved = {
      id: car,
      name: ExpenseName.make("Car"),
      kind: "debt" as const,
      cadence: { _tag: "Biweekly" as const, from: Day.make("2026-10-30") },
      amount: dollars(229),
      balance: dollars(12749),
      categoryId: null
    }

    expect(requestOf(OutMessage.SaveExpense(carSaved), plan)).toMatchObject({
      _tag: "ChangeExpense",
      newAmount: null,
      balance: { amount: dollars(12749), asOf: today }
    })
    expect(
      requestOf(OutMessage.SaveExpense({ ...carSaved, amount: dollars(230), balance: dollars(12000) }), plan)
    ).toMatchObject({
      newAmount: { amount: dollars(230), from: today },
      balance: { amount: dollars(12000), asOf: today }
    })
    expect(
      requestOf(
        OutMessage.SaveExpense({ ...carSaved, id: gym, name: ExpenseName.make("Gym"), kind: "bill", balance: null }),
        plan
      )
    ).toEqual({
      _tag: "ChangeExpense",
      expenseId: gym,
      name: "Gym",
      kind: "bill",
      cadence: carSaved.cadence,
      newAmount: { amount: dollars(229), from: today },
      endsOn: "2027-07-15"
    })
    expect(requestOf(OutMessage.SaveExpense({ ...carSaved, id: null }), plan)).toEqual({
      _tag: "AddExpense",
      name: "Car",
      kind: "debt",
      cadence: carSaved.cadence,
      amount: dollars(229),
      balance: { amount: dollars(12749), asOf: today }
    })
  })

  it("a wish is added or changed with its deadline and start day when it has them", () => {
    const wish = { name: WishName.make("Kayak"), cost: { _tag: "Fixed" as const, amount: dollars(1200) } }
    const jan = Day.make("2027-01-01")

    expect(requestOf(OutMessage.SaveWish({ id: null, ...wish, deadline: null, startsOn: null }), plan)).toEqual({
      _tag: "AddWish",
      ...wish
    })
    expect(requestOf(OutMessage.SaveWish({ id: null, ...wish, deadline: null, startsOn: jan }), plan)).toEqual({
      _tag: "AddWish",
      ...wish,
      startsOn: jan
    })
    expect(requestOf(OutMessage.SaveWish({ id: Tablet, ...wish, deadline: today, startsOn: jan }), plan)).toEqual({
      _tag: "ChangeWish",
      wishId: Tablet,
      ...wish,
      deadline: today,
      startsOn: jan
    })
  })

  it("a changed wish without a deadline or start day has them cleared", () => {
    const wish = { name: WishName.make("Kayak"), cost: { _tag: "Fixed" as const, amount: dollars(1200) } }

    expect(requestOf(OutMessage.SaveWish({ id: Tablet, ...wish, deadline: null, startsOn: null }), plan)).toEqual({
      _tag: "ChangeWish",
      wishId: Tablet,
      ...wish,
      clearDeadline: true,
      clearStartsOn: true
    })
  })

  it("an expense linked to a budget category sends it, and one without leaves it out so the link is cleared", () => {
    const fun = {
      id: null,
      name: ExpenseName.make("Fun money"),
      kind: "fun" as const,
      cadence: monthly9,
      amount: dollars(2000),
      balance: null,
      categoryId: "c-fun"
    }

    expect(requestOf(OutMessage.SaveExpense(fun), plan)).toEqual({
      _tag: "AddExpense",
      name: "Fun money",
      kind: "fun",
      cadence: monthly9,
      amount: dollars(2000),
      categoryId: "c-fun"
    })
    expect(requestOf(OutMessage.SaveExpense({ ...fun, id: gym }), plan)).toMatchObject({
      _tag: "ChangeExpense",
      categoryId: "c-fun"
    })
    expect(requestOf(OutMessage.SaveExpense({ ...fun, id: gym, categoryId: null }), plan)).not.toHaveProperty(
      "categoryId"
    )
  })
})
