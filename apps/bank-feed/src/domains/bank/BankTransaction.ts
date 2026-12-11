import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"

export const Amount = Schema.Int.pipe(Schema.brand("Amount"))

export type Amount = typeof Amount.Type

export const BankTransaction = Schema.Struct({
  date: Day,
  description: Schema.String,
  kind: Schema.NullOr(Schema.String),
  amount: Amount,
  balance: Schema.NullOr(Amount),
  pending: Schema.Boolean
})

export type BankTransaction = typeof BankTransaction.Type

export type Read = {
  readonly transactions: ReadonlyArray<BankTransaction>
  readonly problems: ReadonlyArray<string>
}

export const money = (amount: number): string =>
  `${amount < 0 ? "-" : ""}$${(Math.abs(amount) / 100).toLocaleString("en-CA", { minimumFractionDigits: 2 })}`
