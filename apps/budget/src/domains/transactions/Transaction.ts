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

export const Assignment = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {}),
  Schema.TaggedStruct("Transfer", { accountId: AccountId }),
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

const sum = (transactions: ReadonlyArray<Transaction>): Milliunits =>
  milliunits(transactions.reduce((total, transaction) => total + transaction.amount, 0))

export const balancesOf = (transactions: ReadonlyArray<Transaction>, accountId: AccountId): Balances => {
  const own = transactions.filter((transaction) => transaction.accountId === accountId)
  const cleared = sum(own.filter((transaction) => transaction.cleared !== "uncleared"))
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

const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

const leap = (year: number): boolean => (year % 100 === 0 ? year % 400 === 0 : year % 4 === 0)

const daysIn = (year: number, month: number): number =>
  month === 2 && leap(year) ? 29 : (monthLengths[month - 1] ?? 0)

export const realDay = (day: string): boolean => {
  const year = Number(day.slice(0, 4))
  const dayOfMonth = Number(day.slice(8, 10))

  return dayOfMonth >= 1 && dayOfMonth <= daysIn(year, Number(day.slice(5, 7)))
}

export const TransactionDate = Day.check(Schema.makeFilter((day: string) => realDay(day) || "Use a real date"))

export class PayeeExists extends Schema.TaggedError<PayeeExists, { readonly brand: unique symbol }>()("PayeeExists", {
  payeeId: PayeeId
}) {
  override get message() {
    return "Another payee already has that name"
  }
}
