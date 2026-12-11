import { Events, State } from "@livestore/livestore"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import { Cents, SignedCents } from "../../kernel/Money.ts"
import { Expense } from "./Expense.ts"
import { Income, LumpSum, PaySchedule } from "./Income.ts"
import { Wish } from "./Wish.ts"
import { Allocation } from "./Allocation.ts"
import { PurchasePick, TaggedPurchase } from "./Purchase.ts"

const { text } = State.SQLite

const record = (name: string) =>
  State.SQLite.table({
    name,
    columns: { id: text({ primaryKey: true }), data: text(), closed_on: text({ nullable: true }) }
  })

export const tables = {
  settings: State.SQLite.table({
    name: "plan_settings",
    columns: { key: text({ primaryKey: true }), data: text() }
  }),
  lumpSums: record("plan_lump_sums"),
  incomes: record("plan_incomes"),
  expenses: record("plan_expenses"),
  wishes: record("plan_wishes")
}

export const Held = Schema.Struct({ categoryId: Schema.String, amount: Cents })

export type Held = typeof Held.Type

export const Cash = Schema.Struct({
  cash: SignedCents,
  floor: Cents,
  countedOn: Day,
  held: Schema.optionalKey(Schema.Array(Held))
})

export type Cash = typeof Cash.Type

export const events = {
  payScheduleSet: Events.synced({ name: "v1.PayScheduleSet", schema: Schema.Struct({ schedule: PaySchedule }) }),
  cashCounted: Events.synced({ name: "v1.CashCounted", schema: Cash }),
  lumpSumAdded: Events.synced({ name: "v1.LumpSumAdded", schema: Schema.Struct({ lumpSum: LumpSum }) }),
  lumpSumRemoved: Events.synced({ name: "v1.LumpSumRemoved", schema: Schema.Struct({ id: LumpSumId }) }),
  expenseSaved: Events.synced({ name: "v1.ExpenseSaved", schema: Schema.Struct({ expense: Expense }) }),
  expenseRemoved: Events.synced({ name: "v1.ExpenseRemoved", schema: Schema.Struct({ id: ExpenseId }) }),
  wishSaved: Events.synced({ name: "v1.WishSaved", schema: Schema.Struct({ wish: Wish }) }),
  payScheduleCleared: Events.synced({ name: "v1.PayScheduleCleared", schema: Schema.Struct({}) }),
  incomeSaved: Events.synced({ name: "v1.IncomeSaved", schema: Schema.Struct({ income: Income }) }),
  incomeRemoved: Events.synced({ name: "v1.IncomeRemoved", schema: Schema.Struct({ id: IncomeId }) }),
  allocationSet: Events.synced({ name: "v1.AllocationSet", schema: Schema.Struct({ allocation: Allocation }) }),
  purchasePicked: Events.synced({ name: "v1.PurchasePicked", schema: PurchasePick }),
  taggedPurchasesSeen: Events.synced({
    name: "v1.TaggedPurchasesSeen",
    schema: Schema.Struct({ unmatched: Schema.Array(TaggedPurchase) })
  }),
  wishClosed: Events.synced({
    name: "v1.WishClosed",
    schema: Schema.Struct({ id: WishId, on: Day, outcome: Schema.Literals(["bought", "dropped"]) })
  })
}

const scheduleJson = Schema.encodeSync(Schema.fromJsonString(PaySchedule))
const cashJson = Schema.encodeSync(Schema.fromJsonString(Cash))
const lumpSumJson = Schema.encodeSync(Schema.fromJsonString(LumpSum))
const incomeJson = Schema.encodeSync(Schema.fromJsonString(Income))
const expenseJson = Schema.encodeSync(Schema.fromJsonString(Expense))
const wishJson = Schema.encodeSync(Schema.fromJsonString(Wish))
const pickJson = Schema.encodeSync(Schema.fromJsonString(PurchasePick))
const unmatchedJson = Schema.encodeSync(Schema.fromJsonString(Schema.Array(TaggedPurchase)))
const allocationJson = Schema.encodeSync(Schema.fromJsonString(Allocation))

export const materializers = State.SQLite.materializers(events, {
  "v1.PayScheduleSet": ({ schedule }) =>
    tables.settings.insert({ key: "schedule", data: scheduleJson(schedule) }).onConflict("key", "replace"),
  "v1.CashCounted": (cash) =>
    tables.settings.insert({ key: "cash", data: cashJson(cash) }).onConflict("key", "replace"),
  "v1.LumpSumAdded": ({ lumpSum }) =>
    tables.lumpSums.insert({ id: lumpSum.id, data: lumpSumJson(lumpSum), closed_on: null }).onConflict("id", "replace"),
  "v1.LumpSumRemoved": ({ id }) => tables.lumpSums.delete().where({ id }),
  "v1.ExpenseSaved": ({ expense }) =>
    tables.expenses.insert({ id: expense.id, data: expenseJson(expense), closed_on: null }).onConflict("id", "replace"),
  "v1.ExpenseRemoved": ({ id }) => tables.expenses.delete().where({ id }),
  "v1.WishSaved": ({ wish }) =>
    tables.wishes.insert({ id: wish.id, data: wishJson(wish), closed_on: null }).onConflict("id", "replace"),
  "v1.PayScheduleCleared": () => tables.settings.delete().where({ key: "schedule" }),
  "v1.IncomeSaved": ({ income }) =>
    tables.incomes.insert({ id: income.id, data: incomeJson(income), closed_on: null }).onConflict("id", "replace"),
  "v1.IncomeRemoved": ({ id }) => tables.incomes.delete().where({ id }),
  "v1.AllocationSet": ({ allocation }) =>
    tables.settings.insert({ key: "allocation", data: allocationJson(allocation) }).onConflict("key", "replace"),
  "v1.PurchasePicked": (pick) =>
    tables.settings.insert({ key: `pick:${pick.lineId}`, data: pickJson(pick) }).onConflict("key", "replace"),
  "v1.TaggedPurchasesSeen": ({ unmatched }) =>
    tables.settings.insert({ key: "unmatched", data: unmatchedJson(unmatched) }).onConflict("key", "replace"),
  "v1.WishClosed": ({ id, on }) => tables.wishes.update({ closed_on: on }).where({ id })
})
