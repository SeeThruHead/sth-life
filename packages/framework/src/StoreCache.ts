import type { Store } from "@livestore/livestore"
import { Effect, SynchronizedRef } from "effect"

export const make = Effect.fnUntraced(function* (open: (storeId: string) => Effect.Effect<Store>) {
  const stores = yield* SynchronizedRef.make<ReadonlyMap<string, Store>>(new Map())

  return (storeId: string): Effect.Effect<Store> =>
    SynchronizedRef.modifyEffect(stores, (known) => {
      const found = known.get(storeId)
      if (found !== undefined) return Effect.succeed([found, known] as const)

      return Effect.map(open(storeId), (store) => [store, new Map([...known, [storeId, store]])] as const)
    })
})
