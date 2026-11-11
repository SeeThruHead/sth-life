import { Config, Effect } from "effect"
import * as Jobs from "@sth-life/framework/Jobs.ts"
import { DeliveryFailed, deliverer } from "@sth-life/framework/Outbox.ts"
import type { UserId } from "../../kernel/Ids.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"
import { syncCopy } from "./steps.ts"

const syncOne = (userId: UserId) =>
  syncCopy(userId).pipe(
    Effect.catchCause((cause) => Effect.logWarning("scheduled YNAB sync failed", cause)),
    Effect.annotateLogs({ "user.id": userId })
  )

export const syncEveryone = Effect.gen(function* () {
  const ynab = yield* Ynab

  const copying = yield* ynab.copying
  yield* Effect.forEach(copying, syncOne, { discard: true })
}).pipe(Effect.withSpan("ScheduledYnabSync"))

export const YnabSync = Config.String("YNAB_SYNC").pipe(Config.withDefault("15 * * * *"))

export const scheduledSync = Jobs.onCron(YnabSync, syncEveryone)

export const syncing = Effect.map(Effect.context<Ynab | Transactions>(), (context) => [
  deliverer(Ynab.syncing, (job) =>
    syncCopy(job.userId).pipe(
      Effect.mapError((error) => new DeliveryFailed({ message: error.message })),
      Effect.provideContext(context)
    )
  )
])
