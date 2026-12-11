import { Context, Schema } from "effect"
import type { Effect, Stream } from "effect"
import { EventId } from "@sth-life/kernel/Ids.ts"

export const Outgoing = Schema.Struct({
  id: EventId,
  topic: Schema.String,
  payload: Schema.String,
  at: Schema.String
})

export type Outgoing = typeof Outgoing.Type

export const Published = Schema.Struct({
  publisher: Schema.String,
  seq: Schema.Int,
  ...Outgoing.fields
})

export type Published = typeof Published.Type

export class Bus extends Context.Service<
  Bus,
  {
    readonly append: (publisher: string, events: ReadonlyArray<Outgoing>) => Effect.Effect<void>
    readonly after: (publisher: string, seq: number, limit: number) => Effect.Effect<ReadonlyArray<Published>>
    readonly appended: (publisher: string) => Stream.Stream<number>
  }
>()("sth-life/framework/Bus") {}
