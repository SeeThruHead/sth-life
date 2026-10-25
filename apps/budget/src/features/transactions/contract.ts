import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { AccountClosed, AccountNotFound } from "../../domains/configuration/Account.ts"
import { BeforeBudget, NoBudget } from "../../domains/configuration/Budget.ts"
import { CategoryNotFound } from "../../domains/configuration/Category.ts"
import { Placement, Recorded, SplitUnbalanced, TrackedNotBudgeted } from "../../domains/transactions/Ledger.ts"
import {
  Memo,
  PayeeEntry,
  PayeeExists,
  PayeeInput,
  PayeeNotFound,
  TransactionDate,
  TransactionNotFound
} from "../../domains/transactions/Transaction.ts"

const amounts =
  "Amounts are whole milliunits: $12.34 is 12340; money out of an account is negative, money in is positive. Dates are YYYY-MM-DD."

const placements =
  'placement says where the money goes in the budget: { _tag: "Category", categoryId } for spending or a refund, { _tag: "ReadyToAssign" } for income, { _tag: "None" } for an account that is only tracked, or { _tag: "Split", lines: [{ to, amount, memo }] } where to is a Category or ReadyToAssign and the line amounts add up to the amount.'

export const ListPayees = Action.query("ListPayees", {
  description: "The payees, by name. search keeps the ones whose name contains it.",
  input: { search: Schema.optionalKey(Schema.String) },
  success: Schema.Array(PayeeEntry),
  error: Schema.Never
})

export const AddPayee = Action.command("AddPayee", {
  description:
    "Add a payee. If one with the same name already exists (ignoring case, punctuation and store numbers), that one is returned instead.",
  input: { name: PayeeInput },
  success: PayeeEntry,
  error: Schema.Never
})

export const RenamePayee = Action.command("RenamePayee", {
  description: "Rename a payee. Its transactions keep it.",
  input: { payeeId: PayeeId, name: PayeeInput },
  success: PayeeEntry,
  error: Schema.Union([PayeeNotFound, PayeeExists])
})

export const RecordTransaction = Action.command("RecordTransaction", {
  description: `Record a transaction in an open account (a tracking account takes only placement None), approved, uncleared unless cleared is true. payeeId is optional (use AddPayee or ListPayees first). ${placements} ${amounts}`,
  input: {
    accountId: AccountId,
    date: TransactionDate,
    amount: Milliunits,
    placement: Placement,
    payeeId: Schema.optionalKey(PayeeId),
    memo: Schema.optionalKey(Memo),
    cleared: Schema.optionalKey(Schema.Boolean)
  },
  success: Recorded,
  error: Schema.Union([
    NoBudget,
    BeforeBudget,
    AccountNotFound,
    AccountClosed,
    CategoryNotFound,
    PayeeNotFound,
    SplitUnbalanced,
    TrackedNotBudgeted
  ])
})

export const ListTransactions = Action.query("ListTransactions", {
  description: `Transactions by date, optionally for one account and between two dates (inclusive). ${amounts}`,
  input: {
    accountId: Schema.optionalKey(AccountId),
    from: Schema.optionalKey(Day),
    through: Schema.optionalKey(Day)
  },
  success: Schema.Array(Recorded),
  error: Schema.Never
})

export const DeleteTransactions = Action.command("DeleteTransactions", {
  description: "Delete transactions. Nothing is deleted if any of them doesn't exist.",
  input: { transactionIds: Schema.NonEmptyArray(TransactionId) },
  success: Schema.Void,
  error: TransactionNotFound
})

export const TransactionsApi = RpcGroup.make(
  ListPayees.rpc,
  AddPayee.rpc,
  RenamePayee.rpc,
  RecordTransaction.rpc,
  ListTransactions.rpc,
  DeleteTransactions.rpc
)

export const TransactionsTools = Toolkit.make(
  ListPayees.tool,
  AddPayee.tool,
  RenamePayee.tool,
  RecordTransaction.tool,
  ListTransactions.tool,
  DeleteTransactions.tool
)
