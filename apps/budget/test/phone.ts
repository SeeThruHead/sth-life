import { BrowserCrypto } from "@effect/platform-browser"
import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Layer, Scope, Stream } from "effect"
import { schema as liveSchema } from "../src/app/LiveSchema.ts"
import { LocalStore, sessions } from "@sth-life/framework/client/api/LocalStore.ts"
import * as StoreCache from "@sth-life/framework/StoreCache.ts"

const schema: LiveStoreSchema = liveSchema

const memory: Layer.Layer<LocalStore> = Layer.effect(
  LocalStore,
  Effect.gen(function* () {
    const scope = yield* Effect.scope

    const make = (storeId: string) =>
      createStore({
        schema,
        storeId,
        disableDevtools: true,
        adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "phone" })
      }).pipe(provideOtel({}), Effect.orDie, Scope.provide(scope))

    const storeFor = yield* StoreCache.make(make)

    return LocalStore.of({
      ...(yield* sessions(storeFor)),
      changes: () => Stream.empty,
      online: () => Stream.make(true)
    })
  })
)

export const Phone = Layer.mergeAll(LocalStore.stores.pipe(Layer.provide(memory)), memory, BrowserCrypto.layer)
