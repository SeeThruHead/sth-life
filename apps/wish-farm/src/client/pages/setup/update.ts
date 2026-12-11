import { Array as Arr, Option, Schema } from "effect"
import type { Update } from "foldkit"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import {
  DayInput,
  ExpenseChoice,
  IncomeChoice,
  choiceOf,
  dateOf,
  expenseOf,
  incomeCadenceOf
} from "../../../domains/plan/Entry.ts"
import { ExpenseCadence, ExpenseKind, ExpenseName, ExpenseNameInput } from "../../../domains/plan/Expense.ts"
import { IncomeCadence, IncomeName, IncomeNameInput, PayLanding } from "../../../domains/plan/Income.ts"
import { WishCost, WishName, WishNameInput } from "../../../domains/plan/Wish.ts"
import { BudgetCategoryView } from "../../../features/budget/contract.ts"
import type { PlanView } from "../../../features/plan/contract.ts"
import { ExpenseId, IncomeId, WishId } from "../../../kernel/Ids.ts"
import { Cents, MoneyInput } from "../../../kernel/Money.ts"

const fields = ["cash", "floor", "name", "amount", "on", "balance", "cost", "deadline", "starts"] as const

export const Field = Schema.Literals(fields)

export type Field = typeof Field.Type

export const Texts = Schema.Struct({
  cash: Form.Text,
  floor: Form.Text,
  name: Form.Text,
  amount: Form.Text,
  on: Form.Text,
  balance: Form.Text,
  cost: Form.Text,
  deadline: Form.Text,
  starts: Form.Text
})

export type Texts = typeof Texts.Type

export const Editor = Schema.Union([
  Schema.TaggedStruct("Cash", { texts: Texts }),
  Schema.TaggedStruct("Income", {
    id: Schema.NullOr(IncomeId),
    choice: IncomeChoice,
    dayBefore: Schema.Boolean,
    average: Schema.Boolean,
    texts: Texts
  }),
  Schema.TaggedStruct("Expense", {
    id: Schema.NullOr(ExpenseId),
    choice: ExpenseChoice,
    kind: ExpenseKind,
    linked: Schema.Boolean,
    categoryId: Schema.String,
    categories: Schema.Array(BudgetCategoryView),
    texts: Texts
  }),
  Schema.TaggedStruct("Wish", {
    id: Schema.NullOr(WishId),
    payoff: Schema.String,
    hasDeadline: Schema.Boolean,
    hasStart: Schema.Boolean,
    texts: Texts
  })
])

export type Editor = typeof Editor.Type

export const Model = Schema.Struct({ editor: Schema.Option(Editor) })

export type Model = typeof Model.Type

export const initial: Model = { editor: Option.none() }

export const Message = defineMessageUnion({
  OpenedCash: {},
  OpenedIncome: { id: Schema.NullOr(IncomeId) },
  OpenedExpense: { id: Schema.NullOr(ExpenseId) },
  OpenedWish: { id: Schema.NullOr(WishId) },
  Edited: { field: Field, value: Schema.String },
  Left: { field: Field },
  ChoseIncome: { choice: IncomeChoice },
  ChoseExpense: { choice: ExpenseChoice },
  ChoseKind: { kind: ExpenseKind },
  ChoseCategory: { categoryId: Schema.String },
  GotCategories: { categories: Schema.Array(BudgetCategoryView) },
  ToggledDayBefore: {},
  ToggledAverage: {},
  ChosePayoff: { expenseId: Schema.String },
  ToggledDeadline: {},
  ToggledStart: {},
  Saved: {},
  Removed: {},
  Dropped: {},
  Cancelled: {},
  MovedWish: { id: WishId, by: Schema.Int }
})

export type Message = typeof Message.Type

export const OutMessage = defineMessageUnion({
  SaveCash: { cash: Cents, floor: Cents },
  SaveIncome: {
    id: Schema.NullOr(IncomeId),
    name: IncomeName,
    cadence: IncomeCadence,
    landing: PayLanding,
    amount: Cents,
    average: Schema.Boolean
  },
  RemoveIncome: { id: IncomeId },
  SaveExpense: {
    id: Schema.NullOr(ExpenseId),
    name: ExpenseName,
    kind: ExpenseKind,
    cadence: ExpenseCadence,
    amount: Cents,
    balance: Schema.NullOr(Cents),
    categoryId: Schema.NullOr(Schema.String)
  },
  LoadCategories: {},
  RemoveExpense: { id: ExpenseId },
  SaveWish: {
    id: Schema.NullOr(WishId),
    name: WishName,
    cost: WishCost,
    deadline: Schema.NullOr(Day),
    startsOn: Schema.NullOr(Day)
  },
  CloseWish: { id: WishId, outcome: Schema.Literals(["bought", "dropped"]) },
  ReorderWishes: { order: Schema.Array(WishId) }
})

export type OutMessage = typeof OutMessage.Type

export type Return = Update.ReturnWithOutMessage<Model, Message, OutMessage>

export type Context = { readonly plan: PlanView; readonly today: Day; readonly connected: boolean }

const asMoney = (amount: number): string => (amount / 100).toFixed(2)

const latest = (amounts: Arr.NonEmptyReadonlyArray<{ readonly amount: number }>): number =>
  Arr.lastNonEmpty(amounts).amount

const filled = (value: string | undefined): Form.Text => (value === undefined ? Form.blank : Form.filled(value))

const texts = (given: Partial<{ readonly [field in Field]: string }>): Texts => ({
  cash: filled(given.cash),
  floor: filled(given.floor),
  name: filled(given.name),
  amount: filled(given.amount),
  on: filled(given.on),
  balance: filled(given.balance),
  cost: filled(given.cost),
  deadline: filled(given.deadline),
  starts: filled(given.starts)
})

const cashEditor = (context: Context): Editor => ({
  _tag: "Cash",
  texts: texts({ cash: asMoney(context.plan.cash?.cash ?? 0), floor: asMoney(context.plan.cash?.floor ?? 0) })
})

const incomeEditor = (context: Context, id: IncomeId | null): Editor => {
  const income = context.plan.incomes.find((each) => each.id === id)

  if (income === undefined)
    return {
      _tag: "Income",
      id: null,
      choice: "monthly",
      dayBefore: false,
      average: false,
      texts: texts({ on: context.today })
    }

  return {
    _tag: "Income",
    id: income.id,
    choice: choiceOf(income.cadence),
    dayBefore: income.landing === "dayBefore",
    average: income.estimate === true,
    texts: texts({
      name: income.name,
      amount: asMoney(latest(income.amounts)),
      on: dateOf(income.cadence, context.today)
    })
  }
}

const expenseChoiceOf = (cadence: ExpenseCadence): ExpenseChoice => {
  if (cadence._tag === "Biweekly") return "everyOtherWeek"

  if (cadence._tag === "Yearly") return "yearly"

  return cadence._tag === "Once" ? "once" : "monthly"
}

const expenseEditor = (context: Context, id: ExpenseId | null): Editor => {
  const expense = context.plan.expenses.find((each) => each.id === id)
  const unlinked = { linked: false, categoryId: "", categories: [] }

  if (expense === undefined)
    return {
      _tag: "Expense",
      id: null,
      choice: "monthly",
      kind: "bill",
      ...unlinked,
      texts: texts({ on: context.today })
    }

  return {
    _tag: "Expense",
    id: expense.id,
    choice: expenseChoiceOf(expense.cadence),
    kind: expense.kind,
    linked: expense.budgetId !== undefined,
    categoryId: expense.categoryId ?? "",
    categories: [],
    texts: texts({
      name: expense.name,
      amount: asMoney(latest(expense.amounts)),
      on: dateOf(expense.cadence, context.today),
      ...(expense.balance === undefined ? {} : { balance: asMoney(expense.balance.amount) })
    })
  }
}

const wishEditor = (context: Context, id: WishId | null): Editor => {
  const wish = context.plan.wishes.find((each) => each.id === id)

  if (wish === undefined)
    return {
      _tag: "Wish",
      id: null,
      payoff: "",
      hasDeadline: false,
      hasStart: false,
      texts: texts({ deadline: context.today, starts: context.today })
    }

  return {
    _tag: "Wish",
    id: wish.id,
    payoff: wish.cost._tag === "PaysOff" ? wish.cost.expenseId : "",
    hasDeadline: wish.deadline !== undefined,
    hasStart: wish.startsOn !== undefined,
    texts: texts({
      name: wish.name,
      deadline: wish.deadline ?? context.today,
      starts: wish.startsOn ?? context.today,
      ...(wish.cost._tag === "Fixed" ? { cost: asMoney(wish.cost.amount) } : {})
    })
  }
}

const nameRule = (editor: Editor): Form.Rule => {
  if (editor._tag === "Expense") return ExpenseNameInput

  if (editor._tag === "Wish") return WishNameInput

  return IncomeNameInput
}

const ruleOf = (editor: Editor, field: Field): Form.Rule => {
  if (field === "name") return nameRule(editor)

  return ["on", "deadline", "starts"].includes(field) ? DayInput : MoneyInput
}

const neededFields = (editor: Editor): ReadonlyArray<Field> => {
  if (editor._tag === "Cash") return ["cash", "floor"]

  if (editor._tag === "Income") return editor.choice === "twiceAMonth" ? ["name", "amount"] : ["name", "amount", "on"]

  if (editor._tag === "Expense")
    return editor.kind === "debt" ? ["name", "amount", "on", "balance"] : ["name", "amount", "on"]

  return [
    "name",
    ...(editor.payoff === "" ? (["cost"] as const) : []),
    ...(editor.hasDeadline ? (["deadline"] as const) : []),
    ...(editor.hasStart ? (["starts"] as const) : [])
  ]
}

const withTexts = (editor: Editor, change: (all: Texts) => Texts): Editor => ({
  ...editor,
  texts: change(editor.texts)
})

const edited = (editor: Editor, field: Field, value: string): Editor =>
  withTexts(editor, (all) => ({ ...all, [field]: Form.edit(ruleOf(editor, field))(all[field], value) }))

const left = (editor: Editor, field: Field): Editor =>
  withTexts(editor, (all) => ({ ...all, [field]: Form.leave(ruleOf(editor, field))(all[field]) }))

const checked = (editor: Editor): Editor =>
  withTexts(editor, (all) =>
    neededFields(editor).reduce(
      (each, field) => ({ ...each, [field]: Form.validate(ruleOf(editor, field))(all[field].value) }),
      all
    )
  )

const valueOf = <A>(rule: Schema.Codec<A, string>, text: Form.Text): Option.Option<A> =>
  Schema.decodeOption(rule)(text.value)

const outOf = (editor: Editor, context: Context): Option.Option<OutMessage> => {
  const all = editor.texts

  if (editor._tag === "Cash")
    return Option.map(
      Option.all({ cash: valueOf(MoneyInput, all.cash), floor: valueOf(MoneyInput, all.floor) }),
      OutMessage.SaveCash
    )

  if (editor._tag === "Income")
    return Option.map(
      Option.all({
        name: valueOf(IncomeNameInput, all.name),
        amount: valueOf(MoneyInput, all.amount),
        on: editor.choice === "twiceAMonth" ? Option.some(context.today) : valueOf(DayInput, all.on)
      }),
      ({ name, amount, on }) =>
        OutMessage.SaveIncome({
          id: editor.id,
          name,
          cadence: incomeCadenceOf(editor.choice, on),
          landing: editor.dayBefore ? "dayBefore" : "onTheDay",
          amount,
          average: editor.average
        })
    )

  if (editor._tag === "Expense")
    return Option.map(
      Option.all({
        name: valueOf(ExpenseNameInput, all.name),
        amount: valueOf(MoneyInput, all.amount),
        on: valueOf(DayInput, all.on),
        balance:
          editor.kind === "debt"
            ? Option.map(valueOf(MoneyInput, all.balance), Option.some)
            : Option.some(Option.none())
      }),
      ({ name, amount, on, balance }) => {
        const charged = expenseOf(editor.choice, on, amount)

        return OutMessage.SaveExpense({
          id: editor.id,
          name,
          kind: editor.kind,
          cadence: charged.cadence,
          amount: charged.amount,
          balance: Option.getOrNull(balance),
          categoryId: editor.categoryId === "" ? null : editor.categoryId
        })
      }
    )

  return Option.map(
    Option.all({
      name: valueOf(WishNameInput, all.name),
      cost:
        editor.payoff === ""
          ? Option.map(valueOf(MoneyInput, all.cost), (amount): WishCost => ({ _tag: "Fixed", amount }))
          : Option.some<WishCost>({ _tag: "PaysOff", expenseId: ExpenseId.make(editor.payoff) }),
      deadline: editor.hasDeadline
        ? Option.map(valueOf(DayInput, all.deadline), Option.some)
        : Option.some(Option.none()),
      startsOn: editor.hasStart ? Option.map(valueOf(DayInput, all.starts), Option.some) : Option.some(Option.none())
    }),
    ({ name, cost, deadline, startsOn }) =>
      OutMessage.SaveWish({
        id: editor.id,
        name,
        cost,
        deadline: Option.getOrNull(deadline),
        startsOn: Option.getOrNull(startsOn)
      })
  )
}

const closed: Model = { editor: Option.none() }

const saved = (model: Model, context: Context): Return =>
  Option.match(model.editor, {
    onNone: () => ({ model }),
    onSome: (editor) =>
      Option.match(outOf(editor, context), {
        onNone: () => ({ model: { editor: Option.some(checked(editor)) } }),
        onSome: (outMessage) => ({ model: closed, outMessage })
      })
  })

const removalOf = (editor: Editor): Option.Option<OutMessage> => {
  if (editor._tag === "Income")
    return Option.map(Option.fromNullishOr(editor.id), (id) => OutMessage.RemoveIncome({ id }))

  if (editor._tag === "Expense")
    return Option.map(Option.fromNullishOr(editor.id), (id) => OutMessage.RemoveExpense({ id }))

  if (editor._tag === "Wish")
    return Option.map(Option.fromNullishOr(editor.id), (id) => OutMessage.CloseWish({ id, outcome: "bought" }))

  return Option.none()
}

const droppedOf = (editor: Editor): Option.Option<OutMessage> =>
  editor._tag === "Wish"
    ? Option.map(Option.fromNullishOr(editor.id), (id) => OutMessage.CloseWish({ id, outcome: "dropped" }))
    : Option.none()

const removed = (model: Model, of: (editor: Editor) => Option.Option<OutMessage>): Return =>
  Option.match(Option.flatMap(model.editor, of), {
    onNone: () => ({ model: closed }),
    onSome: (outMessage) => ({ model: closed, outMessage })
  })

const moved = (context: Context, id: WishId, by: number): Return => {
  const order = context.plan.wishes.map((wish) => wish.id)
  const from = order.indexOf(id)
  const to = Math.min(order.length - 1, Math.max(0, from + by))
  const without = order.filter((each) => each !== id)

  return {
    model: closed,
    outMessage: OutMessage.ReorderWishes({ order: [...without.slice(0, to), id, ...without.slice(to)] })
  }
}

const change = (model: Model, step: (editor: Editor) => Editor): Return => ({
  model: { editor: Option.map(model.editor, step) }
})

const openedExpense = (context: Context, id: ExpenseId | null): Return => {
  const editor = expenseEditor(context, id)
  const model = { editor: Option.some(editor) }

  if (!context.connected) return { model }

  return editor._tag === "Expense" && !editor.linked ? { model, outMessage: OutMessage.LoadCategories() } : { model }
}

export const update = (model: Model, message: Message, context: Context): Return =>
  Message.match<Return>(message, {
    OpenedCash: () => ({ model: { editor: Option.some(cashEditor(context)) } }),
    OpenedIncome: ({ id }) => ({ model: { editor: Option.some(incomeEditor(context, id)) } }),
    OpenedExpense: ({ id }) => openedExpense(context, id),
    OpenedWish: ({ id }) => ({ model: { editor: Option.some(wishEditor(context, id)) } }),
    Edited: ({ field, value }) => change(model, (editor) => edited(editor, field, value)),
    Left: ({ field }) => change(model, (editor) => left(editor, field)),
    ChoseIncome: ({ choice }) => change(model, (editor) => (editor._tag === "Income" ? { ...editor, choice } : editor)),
    ChoseExpense: ({ choice }) =>
      change(model, (editor) => (editor._tag === "Expense" ? { ...editor, choice } : editor)),
    ChoseKind: ({ kind }) => change(model, (editor) => (editor._tag === "Expense" ? { ...editor, kind } : editor)),
    ChoseCategory: ({ categoryId }) =>
      change(model, (editor) => (editor._tag === "Expense" ? { ...editor, categoryId } : editor)),
    GotCategories: ({ categories }) =>
      change(model, (editor) => (editor._tag === "Expense" ? { ...editor, categories } : editor)),
    ToggledDayBefore: () =>
      change(model, (editor) => (editor._tag === "Income" ? { ...editor, dayBefore: !editor.dayBefore } : editor)),
    ToggledAverage: () =>
      change(model, (editor) => (editor._tag === "Income" ? { ...editor, average: !editor.average } : editor)),
    ChosePayoff: ({ expenseId }) =>
      change(model, (editor) => (editor._tag === "Wish" ? { ...editor, payoff: expenseId } : editor)),
    ToggledDeadline: () =>
      change(model, (editor) => (editor._tag === "Wish" ? { ...editor, hasDeadline: !editor.hasDeadline } : editor)),
    ToggledStart: () =>
      change(model, (editor) => (editor._tag === "Wish" ? { ...editor, hasStart: !editor.hasStart } : editor)),
    Saved: () => saved(model, context),
    Removed: () => removed(model, removalOf),
    Dropped: () => removed(model, droppedOf),
    Cancelled: () => ({ model: closed }),
    MovedWish: ({ id, by }) => moved(context, id, by)
  })
