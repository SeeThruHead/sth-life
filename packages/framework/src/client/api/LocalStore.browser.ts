import { makePersistedAdapter } from "@livestore/adapter-web"
import type { WebAdapterOptions } from "@livestore/adapter-web"
import { createStore, makeShutdownDeferred, provideOtel, queryDb } from "@livestore/livestore"
import type { LiveStoreSchema, ShutdownDeferred } from "@livestore/livestore"
import { Deferred, Effect, Layer, Option, Queue, Ref, Schema, Scope, Stream } from "effect"
import { ownStore } from "@sth-life/kernel/Ids.ts"
import type { StoreId, UserId } from "@sth-life/kernel/Ids.ts"
import * as StoreCache from "../../StoreCache.ts"
import { LocalStore, NotSignedIn } from "./LocalStore.ts"

export type Browser = {
  readonly schema: LiveStoreSchema
  readonly worker: WebAdapterOptions["worker"]
  readonly sharedWorker: WebAdapterOptions["sharedWorker"]
}

const offlineAfter = "15 seconds"

const unreachable: Stream.Stream<boolean> = Stream.suspend(() =>
  navigator.onLine ? Stream.fromEffect(Effect.as(Effect.sleep(offlineAfter), false)) : Stream.make(false)
)

const queries = (tables: ReadonlyArray<string>) =>
  tables.map((table) =>
    queryDb({ query: `SELECT * FROM ${table}`, schema: Schema.Array(Schema.Unknown) }, { label: table })
  )

export const layer = (browser: Browser): Layer.Layer<LocalStore> =>
  Layer.effect(
    LocalStore,
    Effect.gen(function* () {
      const scope = yield* Effect.scope
      const current = yield* Ref.make(Option.none<UserId>())
      const everything = queries(
        [...browser.schema.state.sqlite.tables.keys()].filter((name) => !name.startsWith("__"))
      )

      const startOver = (shutdown: ShutdownDeferred) =>
        Deferred.await(shutdown).pipe(
          Effect.exit,
          Effect.andThen(Effect.sync(() => globalThis.location.reload())),
          Effect.forkIn(scope)
        )

      const make = Effect.fnUntraced(function* (storeId: StoreId) {
        const shutdown = yield* makeShutdownDeferred
        const store = yield* createStore({
          schema: browser.schema,
          storeId,
          disableDevtools: true,
          shutdownDeferred: shutdown,
          adapter: makePersistedAdapter({
            storage: { type: "opfs" },
            worker: browser.worker,
            sharedWorker: browser.sharedWorker
          })
        }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))
        yield* startOver(shutdown)

        return store
      })

      const storeFor = yield* StoreCache.make(make)

      const use = (userId: UserId) =>
        Effect.tap(storeFor(ownStore(userId)), () => Ref.set(current, Option.some(userId)))

      const user = Effect.flatMap(Ref.get(current), (found) => Effect.fromOption(found, () => new NotSignedIn()))

      const changes = (storeId: StoreId) =>
        Stream.unwrap(
          Effect.map(storeFor(storeId), (store) =>
            Stream.callback<void>((queue) =>
              Effect.acquireRelease(
                Effect.sync(() =>
                  everything.map((query) => store.subscribe(query, () => Queue.offerUnsafe(queue, undefined)))
                ),
                (unsubscribes) => Effect.sync(() => unsubscribes.forEach((unsubscribe) => unsubscribe()))
              )
            )
          )
        )

      const online = (storeId: StoreId) =>
        Stream.unwrap(
          Effect.map(storeFor(storeId), (store) =>
            store.networkStatus.changes.pipe(
              Stream.map((status) => status.isConnected),
              Stream.changes,
              Stream.switchMap((connected) => (connected ? Stream.make(true) : unreachable))
            )
          )
        )

      return LocalStore.of({ open: storeFor, use, user, changes, online })
    })
  )
