import type { LiveStoreSchema } from "@livestore/livestore"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Option, Schema } from "effect"

export type Event = LiveStoreEvent.Input.ForSchema<LiveStoreSchema.Any>

export type Bind = { readonly [key: string]: string | number | null }

export type Ask = (query: string, bindValues: Bind) => unknown

export type Reverse = (ask: Ask, event: Event) => ReadonlyArray<Event>

export type Reverser = { readonly name: string; readonly opposite: (ask: Ask, args: unknown) => ReadonlyArray<Event> }

export const rowsOf =
  <A, I>(schema: Schema.Codec<A, I>) =>
  (ask: Ask, query: string, bindValues: Bind): ReadonlyArray<A> =>
    Schema.decodeUnknownSync(Schema.Array(schema))(ask(query, bindValues))

export const on = <A, I>(
  def: { readonly name: string; readonly schema: Schema.Codec<A, I> },
  opposite: (ask: Ask, args: A) => ReadonlyArray<Event>
): Reverser => ({
  name: def.name,
  opposite: (ask, args) => (Schema.is(def.schema)(args) ? opposite(ask, args) : [])
})

export const reversing = (reversers: ReadonlyArray<Reverser>): Reverse => {
  const byName = new Map(reversers.map((reverser) => [reverser.name, reverser]))

  return (ask, event) =>
    Option.match(Option.fromNullishOr(byName.get(event.name)), {
      onNone: () => [],
      onSome: (reverser) => reverser.opposite(ask, event.args)
    })
}

export const combined =
  (...reverses: ReadonlyArray<Reverse>): Reverse =>
  (ask, event) =>
    reverses.flatMap((reverse) => reverse(ask, event))
