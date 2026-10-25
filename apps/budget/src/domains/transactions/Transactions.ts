import { Array, Context, Effect, Layer, Option } from "effect"
import type { Crypto } from "effect"
import type { Event } from "@sth-life/framework/Live.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { PayeeId, TransactionId } from "../../kernel/Ids.ts"
import type { AccountId, CategoryId, UserId } from "../../kernel/Ids.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import { MoveToItself, sameEnd } from "./Assigning.ts"
import type { MovedAmount } from "./Assigning.ts"
import { events } from "./Events.ts"
import { offBudget, unbalanced } from "./Ledger.ts"
import type { Budgeted, Placement, Recorded, SplitUnbalanced, TrackedNotBudgeted } from "./Ledger.ts"
import { existingPayee } from "./PayeeMatching.ts"
import { PayeeExists, PayeeNotFound, TransactionNotFound } from "./Transaction.ts"
import type { Cleared, Memo, Payee, PayeeEntry } from "./Transaction.ts"
import { TransactionsRepo } from "./TransactionsRepo.ts"
import type { EntryFilter } from "./TransactionsRepo.ts"

export type Move = {
  readonly month: Month
  readonly from: Budgeted
  readonly to: Budgeted
  readonly amount: MovedAmount
}

export type Draft = {
  readonly accountId: AccountId
  readonly date: Day
  readonly payeeId: PayeeId | null
  readonly amount: Milliunits
  readonly memo: Memo
  readonly placement: Placement
  readonly cleared: Cleared
}

export class Transactions extends Context.Service<
  Transactions,
  {
    assign(userId: UserId, categoryId: CategoryId, month: Month, amount: Milliunits): Effect.Effect<void>
    move(userId: UserId, move: Move): Effect.Effect<void, MoveToItself>
    payees(userId: UserId): Effect.Effect<ReadonlyArray<PayeeEntry>>
    addPayee(userId: UserId, name: Payee): Effect.Effect<PayeeEntry>
    renamePayee(userId: UserId, payeeId: PayeeId, name: Payee): Effect.Effect<PayeeEntry, PayeeNotFound | PayeeExists>
    record(
      userId: UserId,
      draft: Draft,
      onBudget: boolean
    ): Effect.Effect<Recorded, PayeeNotFound | SplitUnbalanced | TrackedNotBudgeted>
    list(userId: UserId, filter: EntryFilter): Effect.Effect<ReadonlyArray<Recorded>>
    remove(userId: UserId, ids: ReadonlyArray<TransactionId>): Effect.Effect<void, TransactionNotFound>
  }
>()("budget/domains/transactions/Transactions") {
  static readonly layerNoDeps: Layer.Layer<Transactions, never, TransactionsRepo | Crypto.Crypto> = Layer.effect(
    Transactions,
    Effect.gen(function* () {
      const repo = yield* TransactionsRepo
      const context = yield* Effect.context<Crypto.Crypto>()

      const recorded = (userId: UserId, ...changes: ReadonlyArray<Event>) =>
        repo.record(userId, ...changes).pipe(Effect.orDie)

      const assign = Effect.fn("Transactions.assign")(function* (
        userId: UserId,
        categoryId: CategoryId,
        month: Month,
        amount: Milliunits
      ) {
        yield* recorded(userId, events.moneyAssigned({ categoryId, month, amount }))
      })

      const move = Effect.fn("Transactions.move")(function* (userId: UserId, change: Move) {
        if (sameEnd(change.from, change.to)) return yield* new MoveToItself()
        yield* recorded(userId, events.moneyMoved(change))
      })

      const payees = Effect.fn("Transactions.payees")(function* (userId: UserId) {
        return yield* repo.payees(userId).pipe(Effect.orDie)
      })

      const findPayee = Effect.fnUntraced(function* (userId: UserId, payeeId: PayeeId) {
        const all = yield* payees(userId)

        return yield* Effect.fromOption(
          Array.findFirst(all, (payee) => payee.id === payeeId),
          () => new PayeeNotFound({ payeeId })
        )
      })

      const addPayee = Effect.fn("Transactions.addPayee")(function* (userId: UserId, name: Payee) {
        const all = yield* payees(userId)
        const same = existingPayee(all, name, null)
        if (Option.isSome(same)) return same.value
        const id = yield* newId(PayeeId)
        yield* recorded(userId, events.payeeAdded({ id, name }))

        return { id, name }
      }, Effect.provideContext(context))

      const renamePayee = Effect.fn("Transactions.renamePayee")(function* (
        userId: UserId,
        payeeId: PayeeId,
        name: Payee
      ) {
        yield* findPayee(userId, payeeId)
        const same = existingPayee(yield* payees(userId), name, payeeId)
        if (Option.isSome(same)) return yield* new PayeeExists({ payeeId: same.value.id })
        yield* recorded(userId, events.payeeRenamed({ id: payeeId, name }))

        return { id: payeeId, name }
      })

      const record = Effect.fn("Transactions.record")(function* (userId: UserId, draft: Draft, onBudget: boolean) {
        const tracked = offBudget(draft.accountId, onBudget, draft.placement)
        if (Option.isSome(tracked)) return yield* tracked.value
        if (draft.payeeId !== null) yield* findPayee(userId, draft.payeeId)
        const problem = unbalanced(draft.placement, draft.amount)
        if (Option.isSome(problem)) return yield* problem.value
        const transaction: Recorded = {
          ...draft,
          id: yield* newId(TransactionId),
          flag: "none",
          approved: true,
          externalId: null
        }
        yield* recorded(userId, events.transactionRecorded({ transaction }))

        return transaction
      }, Effect.provideContext(context))

      const list = Effect.fn("Transactions.list")(function* (userId: UserId, filter: EntryFilter) {
        return yield* repo.entries(userId, filter).pipe(Effect.orDie)
      })

      const remove = Effect.fn("Transactions.remove")(function* (userId: UserId, ids: ReadonlyArray<TransactionId>) {
        const found = yield* Effect.forEach(ids, (id) =>
          repo.entry(userId, id).pipe(
            Effect.orDie,
            Effect.map((entry) => ({ id, entry }))
          )
        )
        const missing = Array.findFirst(found, (item) => Option.isNone(item.entry))
        if (Option.isSome(missing)) return yield* new TransactionNotFound({ transactionId: missing.value.id })
        yield* recorded(userId, events.transactionDeleted({ ids }))
      })

      return Transactions.of({ assign, move, payees, addPayee, renamePayee, record, list, remove })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TransactionsRepo.layer))
}
