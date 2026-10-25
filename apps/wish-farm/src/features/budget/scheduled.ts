import { Config, Cron, Effect, Layer, Schedule } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { refreshFromBudget } from "./handlers.ts"

const refreshOne = (userId: UserId) =>
  refreshFromBudget.run({}).pipe(
    Effect.provideService(Actor, Actor.of({ userId })),
    Effect.catchCause((cause) => Effect.logWarning("scheduled budget refresh failed", cause)),
    Effect.annotateLogs({ "user.id": userId })
  )

export const refreshEveryone = Effect.gen(function* () {
  const budget = yield* Budget

  yield* Effect.forEach(yield* budget.connectedUsers, refreshOne, { discard: true })
}).pipe(Effect.withSpan("ScheduledBudgetRefresh"))

export const BudgetRefresh = Config.String("BUDGET_REFRESH").pipe(Config.withDefault("0 * * * *"))

export const scheduledRefresh = Layer.effectDiscard(
  Effect.gen(function* () {
    const expression = yield* BudgetRefresh
    const cron = yield* Effect.fromResult(Cron.parse(expression))

    yield* refreshEveryone.pipe(Effect.repeat(Schedule.cron(cron)), Effect.forkScoped)
  }).pipe(Effect.orDie)
)
