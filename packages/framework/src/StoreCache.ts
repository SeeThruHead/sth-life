import type { Store } from "@livestore/livestore"
import { Effect, SynchronizedRef } from "effect"
import type { StoreId } from "@sth-life/kernel/Ids.ts"

export const make = Effect.fnUntraced(function* (open: (storeId: StoreId) => Effect.Effect<Store>) {
  const stores = yield* SynchronizedRef.make<ReadonlyMap<StoreId, Store>>(new Map())

  return (storeId: StoreId): Effect.Effect<Store> =>
    SynchronizedRef.modifyEffect(stores, (known) => {
      const found = known.get(storeId)

      if (found !== undefined) return Effect.succeed([found, known] as const)

      return Effect.map(open(storeId), (store) => [store, new Map([...known, [storeId, store]])] as const)
    })
})
