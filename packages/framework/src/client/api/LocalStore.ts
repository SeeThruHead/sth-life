import type { Store } from "@livestore/livestore"
import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import type { Stream } from "effect"
import { ownStore } from "@sth-life/kernel/Ids.ts"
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
    use(userId: UserId, storeId?: StoreId): Effect.Effect<Store>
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

type Session = { readonly userId: UserId; readonly storeId: StoreId }

const routed = (session: Option.Option<Session>, storeId: StoreId): StoreId =>
  Option.match(session, {
    onNone: () => storeId,
    onSome: (current) => (ownStore(current.userId) === storeId ? current.storeId : storeId)
  })

export const sessions = Effect.fnUntraced(function* (storeFor: (storeId: StoreId) => Effect.Effect<Store>) {
  const current = yield* Ref.make(Option.none<Session>())

  const use = (userId: UserId, storeId: StoreId = ownStore(userId)) =>
    Effect.tap(storeFor(storeId), () => Ref.set(current, Option.some({ userId, storeId })))

  const user = Effect.flatMap(Ref.get(current), (found) =>
    Effect.fromOption(
      Option.map(found, (session) => session.userId),
      () => new NotSignedIn()
    )
  )

  const open = (storeId: StoreId) => Effect.flatMap(Ref.get(current), (found) => storeFor(routed(found, storeId)))

  return { open, use, user }
})
