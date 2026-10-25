import { Effect, Layer, Schedule } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { refreshFromBudget } from "./handlers.ts"

const refreshOne = (userId: UserId) =>
  refreshFromBudget.run({}).pipe(
    Effect.provideService(Actor, Actor.of({ userId })),
    Effect.catchCause((cause) => Effect.logWarning("hourly budget refresh failed", cause)),
    Effect.annotateLogs({ "user.id": userId })
  )

export const refreshEveryone = Effect.gen(function* () {
  const budget = yield* Budget

  yield* Effect.forEach(yield* budget.connectedUsers, refreshOne, { discard: true })
}).pipe(Effect.withSpan("HourlyBudgetRefresh"))

export const hourlyRefresh = Layer.effectDiscard(
  refreshEveryone.pipe(Effect.repeat(Schedule.cron("0 * * * *")), Effect.forkScoped)
)
