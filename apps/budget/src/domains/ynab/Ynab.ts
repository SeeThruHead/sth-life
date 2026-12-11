import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import type { HttpClient } from "effect/http"
import type { RpcClient, RpcClientError } from "effect/rpc"
import { BudgetApi } from "@sth-life/budget-contract/Budget.ts"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { commit, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { BudgetId, UserId } from "../../kernel/Ids.ts"
import type { Month } from "../../kernel/Month.ts"
import { YnabUnavailable, auditedMonth, monthOfYnab } from "./Plan.ts"
import type { CopyState, YnabRead } from "./Plan.ts"
import { YnabRepo } from "./YnabRepo.ts"
import type { Audit } from "./YnabRepo.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export type BudgetCalls = RpcClient.FromGroup<typeof BudgetApi, RpcClientError.RpcClientError>

export class Connector extends Context.Service<Connector, { readonly calls: Option.Option<BudgetCalls> }>()(
  "budget/domains/ynab/Connector"
) {
  static readonly fromSuite: Layer.Layer<Connector, never, HttpClient.HttpClient> = Layer.effect(
    Connector,
    Effect.map(Effect.option(Internal.client("ynab", BudgetApi)), (calls) => Connector.of({ calls }))
  )
}

const unavailable = (error: { readonly message: string }) => new YnabUnavailable({ reason: error.message })

export class Ynab extends Context.Service<
  Ynab,
  {
    connection(userId: UserId): Effect.Effect<Option.Option<string>, YnabUnavailable>
    connect(userId: UserId, token: string): Effect.Effect<string, YnabUnavailable>
    read(userId: UserId, start: Month): Effect.Effect<YnabRead, YnabUnavailable>
    copy(userId: UserId): Effect.Effect<Option.Option<CopyState>>
    start(userId: UserId, start: Month, budgetId: BudgetId): Effect.Effect<void>
    stop(userId: UserId): Effect.Effect<void>
    readonly copying: Effect.Effect<ReadonlyArray<UserId>>
    written(userId: UserId): Effect.Effect<ReadonlyMap<string, string>>
    apply(
      userId: UserId,
      events: ReadonlyArray<Event>,
      written: ReadonlyMap<string, string>,
      planName: string
    ): Effect.Effect<void>
    failed(userId: UserId, reason: string): Effect.Effect<void>
    audited(userId: UserId, audit: Audit): Effect.Effect<void>
  }
>()("budget/domains/ynab/Ynab") {
  static readonly syncing = defineTopic("ynab.sync", Schema.Struct({ userId: UserId }))

  static readonly layerNoDeps: Layer.Layer<Ynab, never, YnabRepo | Connector | ActorResolver | Stores> = Layer.effect(
    Ynab,
    Effect.gen(function* () {
      const repo = yield* YnabRepo
      const connector = yield* Connector
      const resolver = yield* ActorResolver
      const context = yield* Effect.context<Stores>()

      const callsOf = Effect.fromOption(connector.calls).pipe(
        Effect.mapError(() => new YnabUnavailable({ reason: "The YNAB connector isn't running" }))
      )

      const personFor = Effect.fnUntraced(function* (userId: UserId) {
        const found = yield* resolver.subjectOf(userId)

        const subject = yield* Effect.fromOption(found).pipe(
          Effect.mapError(() => new YnabUnavailable({ reason: "That person isn't known here" }))
        )

        return Internal.personOf("budget", subject)
      })

      const connection = Effect.fn("Ynab.connection")(function* (userId: UserId) {
        const calls = yield* callsOf

        const connected = yield* calls
          .Connection({ person: yield* personFor(userId) })
          .pipe(Effect.mapError(unavailable))

        return Option.map(Option.fromNullishOr(connected), (found) => found.planName)
      })

      const connect = Effect.fn("Ynab.connect")(function* (userId: UserId, token: string) {
        const calls = yield* callsOf

        const connected = yield* calls
          .Connect({ person: yield* personFor(userId), token })
          .pipe(Effect.mapError(unavailable))

        return connected.planName
      })

      const read = Effect.fn("Ynab.read")(function* (userId: UserId, start: Month) {
        const calls = yield* callsOf
        const person = yield* personFor(userId)
        const asked = { person }
        const found = yield* connection(userId)

        const planName = yield* Effect.fromOption(found).pipe(
          Effect.mapError(() => new YnabUnavailable({ reason: "YNAB isn't connected" }))
        )

        const [accounts, groups, payees, summaries, current, transactions, scheduled] = yield* Effect.all(
          [
            calls.Accounts(asked),
            calls.Categories(asked),
            calls.Payees(asked),
            calls.Months(asked),
            calls.CurrentMonth(asked),
            calls.Transactions({ person, since: `${start}-01` }),
            calls.Scheduled(asked)
          ],
          { concurrency: 4 }
        ).pipe(Effect.mapError(unavailable))

        const copied = summaries.filter((summary) => !summary.deleted && monthOfYnab(summary.month) >= start)

        const months = yield* Effect.forEach(copied, (summary) => calls.MonthOf({ person, month: summary.month }), {
          concurrency: 4
        }).pipe(Effect.mapError(unavailable))

        return {
          plan: { planName, accounts, groups, payees, months, transactions, scheduled },
          month: auditedMonth(monthOfYnab(current.month), start)
        }
      })

      const copy = Effect.fn("Ynab.copy")(function* (userId: UserId) {
        return yield* repo.copy(userId).pipe(Effect.orDie)
      })

      const start = Effect.fn("Ynab.start")(function* (userId: UserId, month: Month, budgetId: BudgetId) {
        const now = yield* DateTime.now
        const at = DateTime.formatIso(now)

        yield* repo.start(userId, month, at, budgetId).pipe(Effect.orDie)
      })

      const stop = Effect.fn("Ynab.stop")(function* (userId: UserId) {
        yield* repo.stop(userId).pipe(Effect.orDie)
      })

      const written = Effect.fn("Ynab.written")(function* (userId: UserId) {
        return yield* repo.written(userId).pipe(Effect.orDie)
      })

      const apply = Effect.fn("Ynab.apply")(function* (
        userId: UserId,
        events: ReadonlyArray<Event>,
        entries: ReadonlyMap<string, string>,
        planName: string
      ) {
        const store = yield* storeOf(ownStore(userId))
        yield* commit(store, ...events).pipe(Effect.orDie)
        const now = yield* DateTime.now
        const at = DateTime.formatIso(now)

        yield* repo.synced(userId, entries, { at, planName }).pipe(Effect.orDie)
      }, Effect.provideContext(context))

      const failed = Effect.fn("Ynab.failed")(function* (userId: UserId, reason: string) {
        yield* repo.failed(userId, reason).pipe(Effect.orDie)
      })

      const audited = Effect.fn("Ynab.audited")(function* (userId: UserId, audit: Audit) {
        yield* repo.audited(userId, audit).pipe(Effect.orDie)
      })

      return Ynab.of({
        connection,
        connect,
        read,
        copy,
        start,
        stop,
        copying: repo.copying.pipe(Effect.orDie),
        written,
        apply,
        failed,
        audited
      })
    })
  )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide([YnabRepo.layer, Connector.fromSuite]))
}
