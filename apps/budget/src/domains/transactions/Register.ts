import type { AccountId, TransactionId } from "../../kernel/Ids.ts"
import { shareOf } from "./Ledger.ts"
import type { Placement } from "./Ledger.ts"
import type { Assignment, Cleared, Flag, Memo, Transaction } from "./Transaction.ts"

const changing = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  change: (transaction: Transaction) => Transaction
): ReadonlyArray<Transaction> =>
  transactions.map((transaction) => (ids.includes(transaction.id) ? change(transaction) : transaction))

export const toggledCleared = (cleared: Cleared): Cleared => (cleared === "uncleared" ? "cleared" : "uncleared")

export const withCleared = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  cleared: Cleared
): ReadonlyArray<Transaction> => changing(transactions, ids, (transaction) => ({ ...transaction, cleared }))

export const flagged = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  flag: Flag
): ReadonlyArray<Transaction> => changing(transactions, ids, (transaction) => ({ ...transaction, flag }))

export const categorized = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  assignment: Assignment
): ReadonlyArray<Transaction> => changing(transactions, ids, (transaction) => ({ ...transaction, assignment }))

export const memoed = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  memo: Memo
): ReadonlyArray<Transaction> => changing(transactions, ids, (transaction) => ({ ...transaction, memo }))

export const moved = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  accountId: AccountId
): ReadonlyArray<Transaction> => changing(transactions, ids, (transaction) => ({ ...transaction, accountId }))

export const removed = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>
): ReadonlyArray<Transaction> => transactions.filter((transaction) => !ids.includes(transaction.id))

export const duplicated = (
  transactions: ReadonlyArray<Transaction>,
  ids: ReadonlyArray<TransactionId>,
  newId: (index: number) => TransactionId
): ReadonlyArray<Transaction> => [
  ...transactions,
  ...transactions
    .filter((transaction) => ids.includes(transaction.id))
    .map((transaction, index) => ({ ...transaction, id: newId(index), cleared: "uncleared" as const }))
]

export const saved = (
  transactions: ReadonlyArray<Transaction>,
  transaction: Transaction
): ReadonlyArray<Transaction> =>
  transactions.some((existing) => existing.id === transaction.id)
    ? transactions.map((existing) => (existing.id === transaction.id ? transaction : existing))
    : [...transactions, transaction]

export const assignmentOf = (placement: Placement, transferAccount: AccountId | null): Assignment => {
  if (transferAccount !== null) return { _tag: "Transfer", accountId: transferAccount }

  if (placement._tag === "Split") return { _tag: "Split", lines: placement.lines.map(shareOf) }

  return placement
}

export const reconciledIn = (
  transactions: ReadonlyArray<Transaction>,
  accountId: AccountId
): ReadonlyArray<Transaction> =>
  transactions.map((transaction) =>
    transaction.accountId === accountId && transaction.cleared === "cleared"
      ? { ...transaction, cleared: "reconciled" as const }
      : transaction
  )
