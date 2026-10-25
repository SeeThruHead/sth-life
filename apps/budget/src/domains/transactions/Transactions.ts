import { Context, Effect, Layer } from "effect"
import type { CategoryId, UserId } from "../../kernel/Ids.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import type { Month } from "../../kernel/Month.ts"
import { MoveToItself, sameEnd } from "./Assigning.ts"
import type { MovedAmount } from "./Assigning.ts"
import { events } from "./Events.ts"
import type { Budgeted } from "./Ledger.ts"
import { TransactionsRepo } from "./TransactionsRepo.ts"

export type Move = {
  readonly month: Month
  readonly from: Budgeted
  readonly to: Budgeted
  readonly amount: MovedAmount
}

export class Transactions extends Context.Service<
  Transactions,
  {
    assign(userId: UserId, categoryId: CategoryId, month: Month, amount: Milliunits): Effect.Effect<void>
    move(userId: UserId, move: Move): Effect.Effect<void, MoveToItself>
  }
>()("budget/domains/transactions/Transactions") {
  static readonly layerNoDeps: Layer.Layer<Transactions, never, TransactionsRepo> = Layer.effect(
    Transactions,
    Effect.gen(function* () {
      const repo = yield* TransactionsRepo

      const assign = Effect.fn("Transactions.assign")(function* (
        userId: UserId,
        categoryId: CategoryId,
        month: Month,
        amount: Milliunits
      ) {
        yield* repo.record(userId, events.moneyAssigned({ categoryId, month, amount }))
      })

      const move = Effect.fn("Transactions.move")(function* (userId: UserId, change: Move) {
        if (sameEnd(change.from, change.to)) return yield* new MoveToItself()
        yield* repo.record(userId, events.moneyMoved(change))
      })

      return Transactions.of({ assign, move })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(TransactionsRepo.layer))
}
