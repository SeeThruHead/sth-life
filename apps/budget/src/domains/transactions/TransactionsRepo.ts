import { Context, Effect, Layer } from "effect"
import { commit, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import type { UserId } from "../../kernel/Ids.ts"

export class TransactionsRepo extends Context.Service<
  TransactionsRepo,
  { record(userId: UserId, ...changes: ReadonlyArray<Event>): Effect.Effect<void> }
>()("budget/domains/transactions/TransactionsRepo") {
  static readonly layer: Layer.Layer<TransactionsRepo, never, Stores> = Layer.effect(
    TransactionsRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const record = Effect.fn("TransactionsRepo.record")(
        function* (userId: UserId, ...changes: ReadonlyArray<Event>) {
          const store = yield* storeOf(userId)

          yield* commit(store, ...changes)
        },
        Effect.orDie,
        Effect.provideContext(context)
      )

      return TransactionsRepo.of({ record })
    })
  )
}
