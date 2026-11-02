import type { Store } from "@livestore/livestore"
import { Context, Effect, Layer, Schema } from "effect"
import type { Stream } from "effect"
import type { StoreId, UserId } from "@sth-life/kernel/Ids.ts"
import { Stores } from "../../Stores.ts"

export class NotSignedIn extends Schema.TaggedError<NotSignedIn, { readonly brand: unique symbol }>()(
  "NotSignedIn",
  {}
) {}

export class LocalStore extends Context.Service<
  LocalStore,
  {
    open(storeId: StoreId): Effect.Effect<Store>
    use(userId: UserId): Effect.Effect<Store>
    readonly user: Effect.Effect<UserId, NotSignedIn>
    changes(storeId: StoreId): Stream.Stream<void>
    online(storeId: StoreId): Stream.Stream<boolean>
  }
>()("framework/client/LocalStore") {
  static readonly stores: Layer.Layer<Stores, never, LocalStore> = Layer.effect(
    Stores,
    Effect.map(LocalStore, (local) => Stores.of({ forStore: (storeId) => local.open(storeId) }))
  )
}
