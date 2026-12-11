import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"

export const Cleared = Schema.Literals(["uncleared", "cleared", "reconciled"])

export type Cleared = typeof Cleared.Type

export const Flag = Schema.Literals(["none", "red", "orange", "yellow", "green", "blue", "purple"])

export type Flag = typeof Flag.Type

export const Payee = Schema.String.check(Schema.isMaxLength(100, { message: "Use 100 characters or fewer" })).pipe(
  Schema.brand("Payee"),
  Private.name
)

export type Payee = typeof Payee.Type

export const Memo = Schema.String.check(Schema.isMaxLength(500, { message: "Use 500 characters or fewer" })).pipe(
  Schema.brand("Memo"),
  Private.name
)

export type Memo = typeof Memo.Type

export const SplitShare = Schema.Struct({
  categoryId: Schema.NullOr(CategoryId),
  memo: Memo,
  amount: Milliunits
})

export type SplitShare = typeof SplitShare.Type

export const Assignment = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {}),
  Schema.TaggedStruct("Transfer", { accountId: AccountId }),
  Schema.TaggedStruct("Split", { lines: Schema.Array(SplitShare) }),
  Schema.TaggedStruct("None", {})
])

export type Assignment = typeof Assignment.Type

export const Transaction = Schema.Struct({
  id: TransactionId,
  accountId: AccountId,
  date: Day,
  payee: Payee,
  assignment: Assignment,
  memo: Memo,
  amount: Milliunits,
  cleared: Cleared,
  flag: Flag
})

export type Transaction = typeof Transaction.Type

export type Balances = { readonly cleared: Milliunits; readonly uncleared: Milliunits; readonly working: Milliunits }

type Counted = { readonly amount: Milliunits; readonly cleared: Cleared }

const sum = (entries: ReadonlyArray<{ readonly amount: Milliunits }>): Milliunits =>
  milliunits(entries.reduce((total, entry) => total + entry.amount, 0))

export const clearedBalance = (entries: ReadonlyArray<Counted>): Milliunits =>
  sum(entries.filter((entry) => entry.cleared !== "uncleared"))

export const adjustmentFor = (cleared: Milliunits, balance: Milliunits): Milliunits => milliunits(balance - cleared)

export const adjustmentPayee = "Reconciliation Balance Adjustment"

export const startingPayee = "Starting Balance"

export class ReconcileMismatch extends Schema.TaggedError<ReconcileMismatch, { readonly brand: unique symbol }>()(
  "ReconcileMismatch",
  { difference: Milliunits }
) {
  override get message() {
    return "The bank balance differs from the cleared balance; reconcile with an adjustment to record the difference"
  }
}

export const balancesOf = (transactions: ReadonlyArray<Transaction>, accountId: AccountId): Balances => {
  const own = transactions.filter((transaction) => transaction.accountId === accountId)
  const cleared = clearedBalance(own)
  const uncleared = sum(own.filter((transaction) => transaction.cleared === "uncleared"))

  return { cleared, uncleared, working: milliunits(cleared + uncleared) }
}

export const needsCategory = (transaction: Transaction): boolean => transaction.assignment._tag === "None"

export const newestFirst = (transactions: ReadonlyArray<Transaction>): ReadonlyArray<Transaction> =>
  transactions.toSorted((left, right) => right.date.localeCompare(left.date))

export const PayeeInput = Schema.Trim.pipe(
  Schema.decodeTo(Payee.check(Schema.isNonEmpty({ message: "Name the payee" })))
)

export const PayeeEntry = Schema.Struct({ id: PayeeId, name: Payee })

export type PayeeEntry = typeof PayeeEntry.Type

export class PayeeNotFound extends Schema.TaggedError<PayeeNotFound, { readonly brand: unique symbol }>()(
  "PayeeNotFound",
  { payeeId: PayeeId }
) {
  override get message() {
    return "That payee doesn't exist"
  }
}

export class TransactionNotFound extends Schema.TaggedError<TransactionNotFound, { readonly brand: unique symbol }>()(
  "TransactionNotFound",
  { transactionId: TransactionId }
) {
  override get message() {
    return "That transaction doesn't exist"
  }
}

export const clearedOf = (cleared: boolean | undefined): Cleared => (cleared === true ? "cleared" : "uncleared")

export class PayeeExists extends Schema.TaggedError<PayeeExists, { readonly brand: unique symbol }>()("PayeeExists", {
  payeeId: PayeeId
}) {
  override get message() {
    return "Another payee already has that name"
  }
}
