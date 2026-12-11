import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseName } from "../../../domains/plan/Expense.ts"
import { DayOfMonth, IncomeName } from "../../../domains/plan/Income.ts"
import { ExpenseId, IncomeId, WishId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import * as Sample from "../../sample/sample.ts"
import { Message, OutMessage, initial, update } from "./update.ts"
import type { Context, Model } from "./update.ts"

const today = Day.make("2026-10-24")
const joonId = IncomeId.make("01900000-0000-7000-8000-b00000000001")

const plan = {
  ...Sample.plan,
  incomes: [
    {
      id: joonId,
      name: IncomeName.make("Gig"),
      cadence: { _tag: "SemiMonthly" as const },
      landing: "dayBefore" as const,
      amounts: [{ from: today, amount: dollars(192.34) }] as const,
      startsOn: today
    }
  ]
}

const context: Context = { plan, today, connected: false }
const car = ExpenseId.make("01900000-0000-7000-8000-e00000000003")
const rent = ExpenseId.make("01900000-0000-7000-8000-e00000000001")
const Tablet = WishId.make("01900000-0000-7000-8000-a00000000001")

const run = (model: Model, ...messages: ReadonlyArray<Message>) =>
  messages.reduce<{ readonly model: Model; readonly outMessage?: OutMessage }>(
    (step, message) => update(step.model, message, context),
    { model }
  )

const editorOf = (model: Model) => Option.getOrThrow(model.editor)

const errorsAfter = (...messages: ReadonlyArray<Message>) => {
  const texts = editorOf(run(initial, ...messages, Message.Saved()).model).texts

  return Object.entries(texts).flatMap(([field, text]) => (Form.errors(text).length > 0 ? [field] : []))
}

describe("the setup page", () => {
  it("cash opens with today's cash and floor, and saves them", () => {
    const open = run(initial, Message.OpenedCash())

    expect(editorOf(open.model).texts.cash.value).toBe("3000.00")
    expect(run(open.model, Message.Edited({ field: "cash", value: "2,956.21" }), Message.Saved()).outMessage).toEqual(
      OutMessage.SaveCash({ cash: dollars(2956.21), floor: dollars(1000) })
    )
    expect(run(initial, Message.Saved()).model).toEqual(initial)
  })

  it("a new income needs a name and an amount; twice a month needs no date; landing the day before is a toggle", () => {
    const open = run(initial, Message.OpenedIncome({ id: null }))
    const empty = run(open.model, Message.Saved())

    expect(empty.outMessage).toBeUndefined()
    expect(Form.errors(editorOf(empty.model).texts.name)).toEqual(["Name it: your pay, a bonus, a refund"])
    expect(Form.errors(editorOf(empty.model).texts.amount)).toEqual(["Enter an amount"])

    const saved = run(
      empty.model,
      Message.Edited({ field: "name", value: "Employer" }),
      Message.Edited({ field: "amount", value: "7,312.73" }),
      Message.ChoseIncome({ choice: "twiceAMonth" }),
      Message.ToggledDayBefore(),
      Message.Edited({ field: "on", value: "" }),
      Message.Saved()
    )

    expect(saved.outMessage).toEqual(
      OutMessage.SaveIncome({
        id: null,
        name: IncomeName.make("Employer"),
        cadence: { _tag: "SemiMonthly" },
        landing: "dayBefore",
        amount: dollars(7312.73),
        average: false
      })
    )
    expect(saved.model).toEqual(initial)
  })

  it("an income paid every week can be marked as an average", () => {
    const saved = run(
      run(initial, Message.OpenedIncome({ id: null })).model,
      Message.Edited({ field: "name", value: "Tips" }),
      Message.Edited({ field: "amount", value: "600" }),
      Message.ChoseIncome({ choice: "weekly" }),
      Message.Edited({ field: "on", value: "2026-10-30" }),
      Message.ToggledAverage(),
      Message.Saved()
    )

    expect(saved.outMessage).toEqual(
      OutMessage.SaveIncome({
        id: null,
        name: IncomeName.make("Tips"),
        cadence: { _tag: "Weekly", from: Day.make("2026-10-30") },
        landing: "onTheDay",
        amount: dollars(600),
        average: true
      })
    )
  })

  it("an income opens filled in, keeps its date, and can be removed", () => {
    const open = run(initial, Message.OpenedIncome({ id: joonId }))
    const editor = editorOf(open.model)

    expect([editor.texts.name.value, editor.texts.amount.value]).toEqual(["Gig", "192.34"])
    expect(
      run(
        open.model,
        Message.ChoseIncome({ choice: "monthly" }),
        Message.Edited({ field: "on", value: "2026-11-09" }),
        Message.ToggledDayBefore(),
        Message.Saved()
      ).outMessage
    ).toEqual(
      OutMessage.SaveIncome({
        id: joonId,
        name: IncomeName.make("Gig"),
        cadence: { _tag: "Monthly", day: DayOfMonth.make(9) },
        landing: "onTheDay",
        amount: dollars(192.34),
        average: false
      })
    )
    expect(run(open.model, Message.Removed()).outMessage).toEqual(OutMessage.RemoveIncome({ id: joonId }))
  })

  it("an expense can be a bill, a debt with a balance, or a yearly cost spread over the year", () => {
    const open = run(initial, Message.OpenedExpense({ id: null }))

    const debt = run(
      open.model,
      Message.Edited({ field: "name", value: "Car loan" }),
      Message.Edited({ field: "amount", value: "226.07" }),
      Message.Left({ field: "amount" }),
      Message.ChoseExpense({ choice: "everyOtherWeek" }),
      Message.Edited({ field: "on", value: "2026-11-05" }),
      Message.ChoseKind({ kind: "debt" }),
      Message.Saved()
    )

    expect(debt.outMessage).toBeUndefined()
    expect(Form.errors(editorOf(debt.model).texts.balance)).toEqual(["Enter an amount"])
    expect(run(debt.model, Message.Edited({ field: "balance", value: "12749" }), Message.Saved()).outMessage).toEqual(
      OutMessage.SaveExpense({
        id: null,
        name: ExpenseName.make("Car loan"),
        kind: "debt",
        cadence: { _tag: "Biweekly", from: Day.make("2026-11-05") },
        amount: dollars(226.07),
        balance: dollars(12749),
        categoryId: null
      })
    )
    expect(
      run(
        open.model,
        Message.Edited({ field: "name", value: "Music app" }),
        Message.Edited({ field: "amount", value: "1000" }),
        Message.ChoseExpense({ choice: "spreadYearly" }),
        Message.Edited({ field: "on", value: "2026-12-04" }),
        Message.Saved()
      ).outMessage
    ).toMatchObject({ cadence: { _tag: "Monthly", day: 4 }, amount: dollars(83.33), balance: null })
  })

  it("an existing expense opens with its kind, schedule and balance, and can be removed", () => {
    const carEditor = editorOf(run(initial, Message.OpenedExpense({ id: car })).model)
    const rentEditor = editorOf(run(initial, Message.OpenedExpense({ id: rent })).model)

    expect(carEditor).toMatchObject({ choice: "everyOtherWeek", kind: "debt" })
    expect(carEditor.texts.balance.value).toBe("12749.00")
    expect(rentEditor).toMatchObject({ choice: "monthly", kind: "bill" })
    expect(run(initial, Message.OpenedExpense({ id: car }), Message.Removed()).outMessage).toEqual(
      OutMessage.RemoveExpense({ id: car })
    )
  })

  it("a wish has a cost or pays off a debt, may have a deadline, can be bought, and moves up or down the list", () => {
    const open = run(initial, Message.OpenedWish({ id: null }))
    const named = run(open.model, Message.Edited({ field: "name", value: "Kayak" }))

    expect(run(named.model, Message.Saved()).outMessage).toBeUndefined()
    expect(
      run(named.model, Message.Edited({ field: "cost", value: "1200" }), Message.ToggledDeadline(), Message.Saved())
        .outMessage
    ).toMatchObject({ cost: { _tag: "Fixed", amount: dollars(1200) }, deadline: today })
    expect(run(named.model, Message.ChosePayoff({ expenseId: car }), Message.Saved()).outMessage).toMatchObject({
      cost: { _tag: "PaysOff", expenseId: car },
      deadline: null
    })

    const existing = editorOf(run(initial, Message.OpenedWish({ id: Tablet })).model)
    expect([existing.texts.name.value, existing.texts.cost.value]).toEqual(["Tablet", "1700.00"])
    expect(run(initial, Message.OpenedWish({ id: Tablet }), Message.Removed()).outMessage).toEqual(
      OutMessage.CloseWish({ id: Tablet, outcome: "bought" })
    )
    const order = plan.wishes.map((wish) => wish.id)
    expect(run(initial, Message.MovedWish({ id: Tablet, by: 1 })).outMessage).toEqual(
      OutMessage.ReorderWishes({ order: [order[1] ?? Tablet, Tablet, ...order.slice(2)] })
    )
    expect(run(initial, Message.MovedWish({ id: Tablet, by: -1 })).outMessage).toEqual(
      OutMessage.ReorderWishes({ order })
    )
  })

  it("a pay-off wish and a dated wish open as they are; new entries can't be removed; cancel closes", () => {
    const payoff = editorOf(
      run(initial, Message.OpenedWish({ id: WishId.make("01900000-0000-7000-8000-a00000000005") })).model
    )

    const dated = editorOf(
      run(initial, Message.OpenedWish({ id: WishId.make("01900000-0000-7000-8000-a00000000003") })).model
    )

    expect(payoff).toMatchObject({ payoff: car, hasDeadline: false })
    expect(dated).toMatchObject({ hasDeadline: true })
    expect(dated.texts.deadline.value).toBe("2026-12-31")
    expect(run(initial, Message.OpenedWish({ id: null }), Message.Removed())).toEqual({ model: initial })
    expect(run(initial, Message.OpenedCash(), Message.Removed())).toEqual({ model: initial })
    expect(run(initial, Message.OpenedCash(), Message.Cancelled()).model).toEqual(initial)
    expect(editorOf(run(initial, Message.OpenedCash(), Message.ChoseKind({ kind: "debt" })).model)).toEqual(
      editorOf(run(initial, Message.OpenedCash()).model)
    )
  })

  it("cash with nothing counted yet starts at zero; yearly and one-off expenses open as they are", () => {
    const fresh = { plan: Sample.emptyPlan, today, connected: false }

    const yearly = {
      id: ExpenseId.make("01900000-0000-7000-8000-e00000000091"),
      name: ExpenseName.make("Music app"),
      kind: "bill" as const,
      cadence: { _tag: "Yearly" as const, month: 12, day: DayOfMonth.make(4) },
      amounts: [{ from: today, amount: dollars(1000) }] as const,
      startsOn: today
    }

    const once = {
      ...yearly,
      id: ExpenseId.make("01900000-0000-7000-8000-e00000000092"),
      cadence: { _tag: "Once" as const, day: Day.make("2026-11-30") }
    }

    const withBoth: Context = { plan: { ...plan, expenses: [yearly, once] }, today, connected: false }

    expect(editorOf(update(initial, Message.OpenedCash(), fresh).model).texts.floor.value).toBe("0.00")
    expect(editorOf(update(initial, Message.OpenedExpense({ id: yearly.id }), withBoth).model)).toMatchObject({
      choice: "yearly"
    })
    expect(editorOf(update(initial, Message.OpenedExpense({ id: once.id }), withBoth).model)).toMatchObject({
      choice: "once"
    })
  })

  it("each editor checks only the fields it shows", () => {
    expect(errorsAfter(Message.OpenedCash(), Message.Edited({ field: "floor", value: "" }))).toEqual(["floor"])
    expect(errorsAfter(Message.OpenedIncome({ id: null }), Message.Edited({ field: "on", value: "" }))).toEqual([
      "name",
      "amount",
      "on"
    ])
    expect(errorsAfter(Message.OpenedIncome({ id: null }), Message.ChoseIncome({ choice: "twiceAMonth" }))).toEqual([
      "name",
      "amount"
    ])
    expect(errorsAfter(Message.OpenedExpense({ id: null }))).toEqual(["name", "amount"])
    expect(errorsAfter(Message.OpenedWish({ id: null }), Message.ChosePayoff({ expenseId: car }))).toEqual(["name"])
    expect(
      errorsAfter(
        Message.OpenedWish({ id: null }),
        Message.ToggledDeadline(),
        Message.Edited({ field: "deadline", value: "x" })
      )
    ).toEqual(["name", "cost", "deadline"])
  })

  it("a choice meant for another kind of editor changes nothing", () => {
    const cash = run(initial, Message.OpenedCash()).model

    const unchanged = [
      Message.ChoseIncome({ choice: "once" }),
      Message.ChoseExpense({ choice: "once" }),
      Message.ToggledDayBefore(),
      Message.ToggledAverage(),
      Message.ChosePayoff({ expenseId: car }),
      Message.ToggledDeadline(),
      Message.ToggledStart(),
      Message.ChoseCategory({ categoryId: "c-fun" }),
      Message.GotCategories({ categories: [] })
    ].map((message) => run(cash, message).model)

    expect(unchanged).toEqual(unchanged.map(() => cash))
  })

  it("a wish can be dropped instead of bought; nothing else is dropped", () => {
    expect(run(initial, Message.OpenedWish({ id: Tablet }), Message.Dropped()).outMessage).toEqual(
      OutMessage.CloseWish({ id: Tablet, outcome: "dropped" })
    )
    expect(run(initial, Message.OpenedIncome({ id: joonId }), Message.Dropped())).toEqual({ model: initial })
  })

  it("with YNAB connected, a hand-entered expense loads the budget's categories and can be linked to the one it's spent from", () => {
    const connected: Context = { ...context, connected: true }
    const step = (model: Model, message: Message) => update(model, message, connected)
    const opened = step(initial, Message.OpenedExpense({ id: rent }))

    const categories = [
      { categoryId: "c-fun", name: "Discretionary" },
      { categoryId: "c-food", name: "Groceries" }
    ]

    const loaded = step(opened.model, Message.GotCategories({ categories }))
    const chosen = step(loaded.model, Message.ChoseCategory({ categoryId: "c-fun" }))

    expect(opened.outMessage).toEqual(OutMessage.LoadCategories())
    expect(editorOf(loaded.model)).toMatchObject({ categories, categoryId: "" })
    expect(step(chosen.model, Message.Saved()).outMessage).toMatchObject({ _tag: "SaveExpense", categoryId: "c-fun" })
    expect(step(initial, Message.OpenedExpense({ id: null })).outMessage).toEqual(OutMessage.LoadCategories())
  })

  it("an expense from YNAB, or any expense while YNAB isn't connected, loads no categories; a linked one opens linked", () => {
    const linkedPlan = {
      ...plan,
      expenses: plan.expenses.map((expense) =>
        expense.id === rent ? { ...expense, budgetId: "s-rent" } : { ...expense, categoryId: "c-fun" }
      )
    }

    const connected: Context = { plan: linkedPlan, today, connected: true }

    expect(update(initial, Message.OpenedExpense({ id: rent }), connected).outMessage).toBeUndefined()
    expect(update(initial, Message.OpenedExpense({ id: car }), context).outMessage).toBeUndefined()
    expect(editorOf(update(initial, Message.OpenedExpense({ id: car }), connected).model)).toMatchObject({
      linked: false,
      categoryId: "c-fun"
    })
    expect(editorOf(update(initial, Message.OpenedExpense({ id: rent }), connected).model)).toMatchObject({
      linked: true
    })
  })

  it("a wish can start later: it opens with its start day, needs one when switched on, and saves it", () => {
    const later: Context = {
      ...context,
      plan: {
        ...plan,
        wishes: plan.wishes.map((wish) => (wish.id === Tablet ? { ...wish, startsOn: Day.make("2027-01-01") } : wish))
      }
    }

    const opened = update(initial, Message.OpenedWish({ id: Tablet }), later).model
    const fresh = run(initial, Message.OpenedWish({ id: null }), Message.Edited({ field: "name", value: "FHSA 2027" }))

    const blank = run(
      fresh.model,
      Message.Edited({ field: "cost", value: "8000" }),
      Message.ToggledStart(),
      Message.Edited({ field: "starts", value: "" }),
      Message.Saved()
    )

    expect(editorOf(opened)).toMatchObject({ hasStart: true })
    expect(editorOf(opened).texts.starts.value).toBe("2027-01-01")
    expect(blank.outMessage).toBeUndefined()
    expect(
      run(blank.model, Message.Edited({ field: "starts", value: "2027-01-01" }), Message.Saved()).outMessage
    ).toMatchObject({ _tag: "SaveWish", startsOn: "2027-01-01" })
  })
})
