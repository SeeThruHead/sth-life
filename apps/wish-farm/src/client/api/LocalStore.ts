import type { Store } from "@livestore/livestore"
import { Context, Effect, Layer, Schema } from "effect"
import type { Stream } from "effect"
import { Stores } from "@sth-life/framework/Stores.ts"
import type { UserId } from "../../kernel/Ids.ts"

export class NotSignedIn extends Schema.TaggedError<NotSignedIn, { readonly brand: unique symbol }>()(
  "NotSignedIn",
  {}
) {}

export class LocalStore extends Context.Service<
  LocalStore,
  {
    open(storeId: string): Effect.Effect<Store>
    use(userId: UserId): Effect.Effect<Store>
    readonly user: Effect.Effect<UserId, NotSignedIn>
    changes(userId: UserId): Stream.Stream<void>
    online(userId: UserId): Stream.Stream<boolean>
  }
>()("wish-farm/client/LocalStore") {
  static readonly stores: Layer.Layer<Stores, never, LocalStore> = Layer.effect(
    Stores,
    Effect.map(LocalStore, (local) => Stores.of({ forStore: (storeId) => local.open(storeId) }))
  )
}
