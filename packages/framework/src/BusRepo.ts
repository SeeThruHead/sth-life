import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import { Outgoing } from "./Bus.ts"

export const Waiting = Schema.Struct({ seq: Schema.Int, ...Outgoing.fields })

export type Waiting = typeof Waiting.Type

export class BusRepo extends Context.Service<
  BusRepo,
  {
    readonly enqueue: (event: Outgoing) => Effect.Effect<void>
    readonly waiting: (limit: number) => Effect.Effect<ReadonlyArray<Waiting>>
    readonly sent: (throughSeq: number) => Effect.Effect<void>
    readonly position: (publisher: string) => Effect.Effect<number>
    readonly handled: (publisher: string, seq: number) => Effect.Effect<void>
  }
>()("sth-life/framework/BusRepo") {
  static readonly layer: Layer.Layer<BusRepo, never, SqlClient.SqlClient> = Layer.effect(
    BusRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findWaiting = SqlSchema.findAll({
        Request: Schema.Int,
        Result: Waiting,
        execute: (limit) => sql`
          SELECT seq, id, topic, payload, created_at AS at
          FROM framework_bus_outbox
          ORDER BY seq
          LIMIT ${limit}
        `
      })

      const findPosition = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: Schema.Struct({ seq: Schema.Int }),
        execute: (publisher) => sql`SELECT seq FROM framework_bus_positions WHERE publisher = ${publisher}`
      })

      const enqueue = Effect.fn("BusRepo.enqueue")(function* (event: Outgoing) {
        yield* sql`
          INSERT INTO framework_bus_outbox (id, topic, payload, created_at)
          VALUES (${event.id}, ${event.topic}, ${event.payload}, ${event.at})
        `
      }, Effect.orDie)

      const waiting = Effect.fn("BusRepo.waiting")(function* (limit: number) {
        return yield* findWaiting(limit)
      }, Effect.orDie)

      const sent = Effect.fn("BusRepo.sent")(function* (throughSeq: number) {
        yield* sql`DELETE FROM framework_bus_outbox WHERE seq <= ${throughSeq}`
      }, Effect.orDie)

      const position = Effect.fn("BusRepo.position")(function* (publisher: string) {
        const found = yield* findPosition(publisher)

        return Option.match(found, { onNone: () => 0, onSome: (row) => row.seq })
      }, Effect.orDie)

      const handled = Effect.fn("BusRepo.handled")(function* (publisher: string, seq: number) {
        yield* sql`
          INSERT INTO framework_bus_positions (publisher, seq) VALUES (${publisher}, ${seq})
          ON CONFLICT (publisher) DO UPDATE SET seq = excluded.seq
        `
      }, Effect.orDie)

      return BusRepo.of({ enqueue, waiting, sent, position, handled })
    })
  )
}
