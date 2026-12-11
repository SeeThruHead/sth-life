import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { Person } from "@sth-life/framework/Internal.ts"
import {
  Account,
  Category,
  CategoryGroup,
  Month,
  MonthDetail,
  MonthSummary,
  Payee,
  ScheduledTransaction,
  Transaction
} from "@sth-life/ynab/YnabClient.ts"

export { Account, Category, CategoryGroup, Month, MonthDetail, MonthSummary, Payee, ScheduledTransaction, Transaction }

export class BudgetRefused extends Schema.TaggedError<BudgetRefused, { readonly brand: unique symbol }>()(
  "BudgetRefused",
  { reason: Schema.String }
) {
  override get message() {
    return this.reason
  }
}

export const CommandId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("CommandId"))

export type CommandId = typeof CommandId.Type

export const Target = Schema.Struct({ amount: Schema.Int, date: Schema.NullOr(Schema.String) })

export type Target = typeof Target.Type

const asked = { person: Person }

const commanded = { person: Person, commandId: CommandId }

const query = <const Tag extends string, P extends Schema.Struct.Fields, S extends Schema.Top>(
  tag: Tag,
  payload: P,
  success: S
) => Action.procedure(tag, { payload: { ...asked, ...payload }, success, error: BudgetRefused })

const command = <const Tag extends string, P extends Schema.Struct.Fields, S extends Schema.Top>(
  tag: Tag,
  payload: P,
  success: S
) => Action.procedure(tag, { payload: { ...commanded, ...payload }, success, error: BudgetRefused })

export const Connected = Schema.Struct({ planName: Schema.String })

export type Connected = typeof Connected.Type

export const Connect = Action.procedure("Connect", {
  payload: { ...asked, token: Schema.String },
  success: Connected,
  error: BudgetRefused
})

export const Disconnect = Action.procedure("Disconnect", { payload: asked, success: Schema.Void })
export const Connection = Action.procedure("Connection", { payload: asked, success: Schema.NullOr(Connected) })

export const Categories = query("Categories", {}, Schema.Array(CategoryGroup))
export const Accounts = query("Accounts", {}, Schema.Array(Account))
export const CurrentMonth = query("CurrentMonth", {}, Month)
export const MonthOf = query("MonthOf", { month: Schema.String }, MonthDetail)
export const Months = query("Months", {}, Schema.Array(MonthSummary))
export const Scheduled = query("Scheduled", {}, Schema.Array(ScheduledTransaction))
export const Transactions = query("Transactions", { since: Schema.String }, Schema.Array(Transaction))
export const Payees = query("Payees", {}, Schema.Array(Payee))

export const SetTarget = command("SetTarget", { categoryId: Schema.String, target: Schema.NullOr(Target) }, Schema.Void)
export const MoveCategory = command("MoveCategory", { categoryId: Schema.String, groupId: Schema.String }, Schema.Void)
export const Unschedule = command("Unschedule", { scheduledId: Schema.String }, Schema.Void)

export const EnsureCategory = command(
  "EnsureCategory",
  { group: Schema.String, name: Schema.String },
  Schema.Struct({ categoryId: Schema.String })
)

export const Assign = command(
  "Assign",
  { categoryId: Schema.String, month: Schema.String, change: Schema.Int },
  Schema.Struct({ assigned: Schema.Int })
)

export const BudgetApi = Action.procedures(
  Connect,
  Disconnect,
  Connection,
  Categories,
  Accounts,
  CurrentMonth,
  MonthOf,
  Months,
  Scheduled,
  Transactions,
  Payees,
  SetTarget,
  MoveCategory,
  Unschedule,
  EnsureCategory,
  Assign
)
