import { BrowserCrypto } from "@effect/platform-browser"
import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Layer, Option, Ref, Scope, Stream } from "effect"
import { schema as liveSchema } from "../src/app/LiveSchema.ts"
import { LocalStore, NotSignedIn } from "@sth-life/framework/client/api/LocalStore.ts"
import * as StoreCache from "@sth-life/framework/StoreCache.ts"
import type { UserId } from "../src/kernel/Ids.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

const schema: LiveStoreSchema = liveSchema

const memory: Layer.Layer<LocalStore> = Layer.effect(
  LocalStore,
  Effect.gen(function* () {
    const scope = yield* Effect.scope
    const current = yield* Ref.make(Option.none<UserId>())

    const make = (storeId: string) =>
      createStore({
        schema,
        storeId,
        disableDevtools: true,
        adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "phone" })
      }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))

    const storeFor = yield* StoreCache.make(make)

    return LocalStore.of({
      open: storeFor,
      use: (userId) => Effect.tap(storeFor(ownStore(userId)), () => Ref.set(current, Option.some(userId))),
      user: Effect.flatMap(Ref.get(current), (found) => Effect.fromOption(found, () => new NotSignedIn())),
      changes: () => Stream.empty,
      online: () => Stream.make(true)
    })
  })
)

export const Phone = Layer.mergeAll(LocalStore.stores.pipe(Layer.provide(memory)), memory, BrowserCrypto.layer)
