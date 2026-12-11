import { Schema } from "effect"
import type {
  Account,
  CategoryGroup,
  MonthDetail,
  Payee,
  ScheduledTransaction,
  Transaction
} from "@sth-life/budget-contract/Budget.ts"
import { Month } from "../../kernel/Month.ts"
import { BudgetId } from "../../kernel/Ids.ts"

export type YnabPlan = {
  readonly planName: string
  readonly accounts: ReadonlyArray<Account>
  readonly groups: ReadonlyArray<CategoryGroup>
  readonly payees: ReadonlyArray<Payee>
  readonly months: ReadonlyArray<MonthDetail>
  readonly transactions: ReadonlyArray<Transaction>
  readonly scheduled: ReadonlyArray<ScheduledTransaction>
}

export type YnabRead = { readonly plan: YnabPlan; readonly month: Month }

export const Difference = Schema.Struct({
  what: Schema.Literals(["account", "category", "ready"]),
  name: Schema.String,
  field: Schema.Literals(["balance", "cleared", "assigned", "activity", "available", "ready"]),
  ynab: Schema.Int,
  budget: Schema.Int
})

export type Difference = typeof Difference.Type

export const CopyState = Schema.Struct({
  budgetId: BudgetId,
  start: Month,
  startedAt: Schema.String,
  syncedAt: Schema.NullOr(Schema.String),
  planName: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  audit: Schema.NullOr(Schema.Struct({ month: Month, differences: Schema.Array(Difference) }))
})

export type CopyState = typeof CopyState.Type

export const auditedMonth = (current: Month, start: Month): Month => (current > start ? current : start)

export const monthOfYnab = (month: string): Month => Month.make(month.slice(0, 7))

export class CopyStarted extends Schema.TaggedError<CopyStarted, { readonly brand: unique symbol }>()(
  "CopyStarted",
  {}
) {
  override get message() {
    return "The YNAB copy has already started"
  }
}

export class NoCopy extends Schema.TaggedError<NoCopy, { readonly brand: unique symbol }>()("NoCopy", {}) {
  override get message() {
    return "The YNAB copy hasn't started"
  }
}

export class YnabUnavailable extends Schema.TaggedError<YnabUnavailable, { readonly brand: unique symbol }>()(
  "YnabUnavailable",
  { reason: Schema.String }
) {
  override get message() {
    return this.reason
  }
}

export const YnabTokenInput = Schema.Trim.pipe(
  Schema.decodeTo(Schema.String.check(Schema.isNonEmpty({ message: "Paste the token from YNAB" })))
)
