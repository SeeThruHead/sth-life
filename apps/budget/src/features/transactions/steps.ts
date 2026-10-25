import { Effect } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { monthOf } from "../../kernel/Month.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import { categoriesOf } from "../../domains/transactions/Ledger.ts"
import { searched } from "../../domains/transactions/PayeeMatching.ts"
import { Memo, clearedOf } from "../../domains/transactions/Transaction.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import type {
  AddPayee,
  DeleteTransactions,
  ListPayees,
  ListTransactions,
  RecordTransaction,
  RenamePayee
} from "./contract.ts"

export const listPayees = Effect.fnUntraced(function* (input: Action.Input<typeof ListPayees>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return searched(yield* transactions.payees(actor.userId), input.search ?? "")
})

export const addPayee = Effect.fnUntraced(function* (input: Action.Input<typeof AddPayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.addPayee(actor.userId, input.name)
})

export const renamePayee = Effect.fnUntraced(function* (input: Action.Input<typeof RenamePayee>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.renamePayee(actor.userId, input.payeeId, input.name)
})

export const recordTransaction = Effect.fnUntraced(function* (input: Action.Input<typeof RecordTransaction>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const transactions = yield* Transactions

  yield* configuration.requireMonth(actor.userId, monthOf(input.date))
  const account = yield* configuration.requireOpenAccount(actor.userId, input.accountId)
  yield* Effect.forEach(categoriesOf(input.placement), (categoryId) =>
    configuration.requireCategory(actor.userId, categoryId)
  )

  return yield* transactions.record(
    actor.userId,
    {
      accountId: input.accountId,
      date: input.date,
      amount: input.amount,
      placement: input.placement,
      payeeId: input.payeeId ?? null,
      memo: input.memo ?? Memo.make(""),
      cleared: clearedOf(input.cleared)
    },
    account.onBudget
  )
})

export const listTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof ListTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  return yield* transactions.list(actor.userId, {
    accountId: input.accountId ?? null,
    from: input.from ?? null,
    through: input.through ?? null
  })
})

export const deleteTransactions = Effect.fnUntraced(function* (input: Action.Input<typeof DeleteTransactions>) {
  const actor = yield* Actor
  const transactions = yield* Transactions

  yield* transactions.remove(actor.userId, input.transactionIds)
})
