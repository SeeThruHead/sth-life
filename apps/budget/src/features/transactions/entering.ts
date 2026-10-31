import { Config, Cron, DateTime, Effect, Layer, Option, Schedule, Schema } from "effect"
import { EventLog } from "@sth-life/framework/EventLog.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { DayCutoffHour, dayOf } from "@sth-life/kernel/Day.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"

const midnight = DayCutoffHour.make(0)

const enterBudget = (budget: UserId) =>
  Effect.gen(function* () {
    const identity = yield* Identity
    const transactions = yield* Transactions
    const clock = yield* identity.dayClock(budget)
    const today = dayOf(yield* DateTime.now, { ...clock, cutoffHour: midnight })

    yield* transactions.enterDue(budget, today)
  }).pipe(
    Effect.catchCause((cause) => Effect.logWarning("entering a budget's scheduled transactions failed", cause)),
    Effect.annotateLogs({ "budget.id": budget })
  )

export const enterEveryBudget = Effect.gen(function* () {
  const log = yield* EventLog
  const budgets = (yield* log.storesWith("v1.BudgetCreated")).flatMap((id) =>
    Option.toArray(Schema.decodeOption(UserId)(id))
  )

  yield* Effect.forEach(budgets, enterBudget, { discard: true })
}).pipe(Effect.withSpan("ScheduledEntering"))

export const EnterDue = Config.String("BUDGET_ENTER_DUE").pipe(Config.withDefault("0 * * * *"))

export const scheduledEntering = Layer.effectDiscard(
  Effect.gen(function* () {
    const cron = yield* Effect.fromResult(Cron.parse(yield* EnterDue))

    yield* enterEveryBudget.pipe(Effect.repeat(Schedule.cron(cron)), Effect.forkScoped)
  }).pipe(Effect.orDie)
)
