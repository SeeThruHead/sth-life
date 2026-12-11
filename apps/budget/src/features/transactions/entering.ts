import { Config, DateTime, Effect, Option, Schema } from "effect"
import { EventLog } from "@sth-life/framework/EventLog.ts"
import * as Jobs from "@sth-life/framework/Jobs.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { DayCutoffHour, dayOf } from "@sth-life/kernel/Day.ts"
import { BudgetId } from "../../kernel/Ids.ts"
import { Budgets, ChosenBudget } from "../../domains/budgets/Budgets.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"

const midnight = DayCutoffHour.make(0)

const enterBudget = Effect.fnUntraced(
  function* (budgetId: BudgetId) {
    const identity = yield* Identity
    const transactions = yield* Transactions
    const owner = yield* (yield* Budgets).ownerOf(budgetId)
    const copy = yield* (yield* Ynab).copy(owner)

    if (Option.exists(copy, (found) => found.budgetId === budgetId)) return
    const clock = yield* identity.dayClock(owner)
    const now = yield* DateTime.now
    const today = dayOf(now, { ...clock, cutoffHour: midnight })

    yield* transactions.enterDue(owner, today)
  },
  (entering, budgetId) => Effect.provideService(entering, ChosenBudget, Option.some(budgetId)),
  Effect.catchCause((cause) => Effect.logWarning("entering a budget's scheduled transactions failed", cause)),
  (entering, budgetId) => Effect.annotateLogs(entering, { "budget.id": budgetId })
)

export const enterEveryBudget = Effect.gen(function* () {
  const log = yield* EventLog

  const budgets = (yield* log.storesWith("v1.BudgetCreated")).flatMap((id) =>
    Option.toArray(Schema.decodeOption(BudgetId)(id))
  )

  yield* Effect.forEach(budgets, enterBudget, { discard: true })
}).pipe(Effect.withSpan("ScheduledEntering"))

export const EnterDue = Config.String("BUDGET_ENTER_DUE").pipe(Config.withDefault("0 * * * *"))

export const scheduledEntering = Jobs.onCron(EnterDue, enterEveryBudget)
