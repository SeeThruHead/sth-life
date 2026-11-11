import type { Store } from "@livestore/livestore"
import { Context, Effect, Option, Ref, Schema, Stream } from "effect"
import type { Event, Reverse } from "./Reversal.ts"
import { Stores } from "./Stores.ts"
import type { StoreId } from "@sth-life/kernel/Ids.ts"

export type { Event } from "./Reversal.ts"

export type Bind = { readonly [key: string]: string | number | null }

export class LiveError extends Schema.TaggedError<LiveError, { readonly brand: unique symbol }>()("LiveError", {
  cause: Schema.Defect()
}) {}

export const storeOf = (storeId: StoreId) => Effect.flatMap(Stores, (stores) => stores.forStore(storeId))

export const read = <S extends Schema.Top>(
  store: Store,
  query: string,
  bindValues: Bind,
  schema: S
): Effect.Effect<S["Type"], LiveError, S["DecodingServices"]> =>
  Effect.try({
    try: () => store.query({ query, bindValues }),
    catch: (cause) => new LiveError({ cause })
  }).pipe(
    Effect.flatMap((rows) =>
      Schema.decodeUnknownEffect(schema)(rows).pipe(Effect.mapError((cause) => new LiveError({ cause })))
    ),
    Effect.withSpan("LiveStore.query")
  )

type Deferred = { readonly store: Store; readonly events: ReadonlyArray<Event> }

export type Reversal = { readonly store: Store; readonly events: ReadonlyArray<Event> }

type Recorder = { readonly reverse: Reverse; readonly reversals: Ref.Ref<ReadonlyArray<Reversal>> }

const Pending = Context.Reference<Option.Option<Ref.Ref<ReadonlyArray<Deferred>>>>("sth-life/framework/Live/Pending", {
  defaultValue: () => Option.none()
})

const Recording = Context.Reference<Option.Option<Recorder>>("sth-life/framework/Live/Recording", {
  defaultValue: () => Option.none()
})

const reversedThenCommitted = (store: Store, reverse: Reverse, event: Event): ReadonlyArray<Event> => {
  const opposite = reverse((query, bindValues) => store.query({ query, bindValues }), event)
  store.commit(event)

  return opposite
}

const recorded = (store: Store, events: ReadonlyArray<Event>, recorder: Recorder) =>
  Effect.forEach(events, (event) =>
    Effect.try({
      try: () => reversedThenCommitted(store, recorder.reverse, event),
      catch: (cause) => new LiveError({ cause })
    })
  ).pipe(
    Effect.flatMap((opposites) =>
      Ref.update(recorder.reversals, (all) => [{ store, events: opposites.toReversed().flat() }, ...all])
    )
  )

const commitNow = (store: Store, events: ReadonlyArray<Event>): Effect.Effect<void, LiveError> =>
  Effect.try({
    try: () => store.commit(...events),
    catch: (cause) => new LiveError({ cause })
  }).pipe(Effect.withSpan("LiveStore.commit"))

const leaderWait = "5 seconds"

const reachedLeader = (store: Store): Effect.Effect<void> =>
  store.syncStatusStream().pipe(
    Stream.filter((status) => status.isSynced),
    Stream.runHead,
    Effect.timeoutOption(leaderWait),
    Effect.asVoid,
    Effect.withSpan("LiveStore.reachedLeader")
  )

const committed = (store: Store, events: ReadonlyArray<Event>): Effect.Effect<void, LiveError> =>
  Effect.flatMap(
    Recording,
    Option.match({
      onNone: () => commitNow(store, events),
      onSome: (recorder) => recorded(store, events, recorder).pipe(Effect.withSpan("LiveStore.commit"))
    })
  ).pipe(Effect.andThen(reachedLeader(store)))

export const commit = (store: Store, ...events: ReadonlyArray<Event>): Effect.Effect<void, LiveError> =>
  Effect.flatMap(
    Pending,
    Option.match({
      onNone: () => committed(store, events),
      onSome: (pending) => Ref.update(pending, (all) => [...all, { store, events }])
    })
  )

export const afterSuccess = Effect.fnUntraced(function* <A, E, R>(effect: Effect.Effect<A, E, R>) {
  const pending = yield* Ref.make<ReadonlyArray<Deferred>>([])
  const result = yield* Effect.provideService(effect, Pending, Option.some(pending))
  const deferred = yield* Ref.get(pending)

  yield* Effect.forEach(deferred, (item) => commitNow(item.store, item.events), { discard: true }).pipe(Effect.orDie)
  yield* Effect.forEach(new Set(deferred.map((item) => item.store)), reachedLeader, { discard: true })

  return result
})

export const reversible = Effect.fnUntraced(function* <A, E, R>(reverse: Reverse, effect: Effect.Effect<A, E, R>) {
  const reversals = yield* Ref.make<ReadonlyArray<Reversal>>([])
  const result = yield* Effect.provideService(effect, Recording, Option.some({ reverse, reversals }))

  return { result, reversals: (yield* Ref.get(reversals)).filter((reversal) => reversal.events.length > 0) }
})

export const reversed = (reverse: Reverse, reversals: ReadonlyArray<Reversal>) =>
  Effect.map(
    reversible(
      reverse,
      Effect.forEach(reversals, (reversal) => commit(reversal.store, ...reversal.events), { discard: true })
    ),
    (done) => done.reversals
  )

export type Encoded = { readonly name: string; readonly args: unknown }

export const encoded = <T, E>(
  def: { readonly name: string; readonly schema: Schema.Codec<T, E> },
  args: T
): Effect.Effect<Encoded, Schema.SchemaError> =>
  Effect.map(Schema.encodeEffect(def.schema)(args), (encodedArgs) => ({ name: def.name, args: encodedArgs }))
