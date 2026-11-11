import { Effect, Layer } from "effect"
import { DeliveryFailed, Outbox } from "@sth-life/framework/Outbox.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { UserId } from "../../kernel/Ids.ts"

export type Job = { readonly userId: UserId }

export const handOver = (job: Job): Effect.Effect<void, DeliveryFailed, Budget> =>
  Effect.flatMap(Budget, (budget) => budget.handOver(job.userId)).pipe(
    Effect.catchTag("BudgetUnavailable", (error) => Effect.fail(new DeliveryFailed({ message: error.reason }))),
    Effect.withSpan("Budget.handingOver")
  )

export const handingOver = Layer.effectDiscard(
  Effect.gen(function* () {
    const budget = yield* Budget
    const outbox = yield* Outbox

    const tokenHolders = yield* budget.tokenHolders
    yield* Effect.forEach(tokenHolders, (userId) => outbox.enqueue(Budget.handingOver, { userId }), {
      discard: true
    })
  })
)
