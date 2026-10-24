import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import { Published } from "@sth-life/framework/Bus.ts"
import type { Outgoing } from "@sth-life/framework/Bus.ts"

export const migrations = {
  "0001_bus_events": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE bus_events (
        publisher TEXT NOT NULL,
        seq INTEGER NOT NULL,
        id TEXT NOT NULL UNIQUE,
        topic TEXT NOT NULL,
        payload TEXT NOT NULL,
        at TEXT NOT NULL,
        PRIMARY KEY (publisher, seq)
      )
    `
  })
}

export class BusLogRepo extends Context.Service<
  BusLogRepo,
  {
    readonly append: (publisher: string, events: ReadonlyArray<Outgoing>) => Effect.Effect<number>
    readonly after: (publisher: string, seq: number, limit: number) => Effect.Effect<ReadonlyArray<Published>>
  }
>()("sth-life/platform/BusLogRepo") {
  static readonly layer: Layer.Layer<BusLogRepo, never, SqlClient.SqlClient> = Layer.effect(
    BusLogRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const known = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: Schema.Struct({ seq: Schema.Int }),
        execute: (id) => sql`SELECT seq FROM bus_events WHERE id = ${id}`
      })

      const last = SqlSchema.findOne({
        Request: Schema.String,
        Result: Schema.Struct({ seq: Schema.Int }),
        execute: (publisher) => sql`SELECT COALESCE(MAX(seq), 0) AS seq FROM bus_events WHERE publisher = ${publisher}`
      })

      const findAfter = SqlSchema.findAll({
        Request: Schema.Struct({ publisher: Schema.String, seq: Schema.Int, limit: Schema.Int }),
        Result: Published,
        execute: ({ publisher, seq, limit }) => sql`
          SELECT publisher, seq, id, topic, payload, at
          FROM bus_events
          WHERE publisher = ${publisher} AND seq > ${seq}
          ORDER BY seq
          LIMIT ${limit}
        `
      })

      const insert = Effect.fn("BusLogRepo.insert")(function* (publisher: string, event: Outgoing) {
        const seq = (yield* last(publisher)).seq + 1
        yield* sql`
          INSERT INTO bus_events (publisher, seq, id, topic, payload, at)
          VALUES (${publisher}, ${seq}, ${event.id}, ${event.topic}, ${event.payload}, ${event.at})
        `

        return seq
      })

      const appendOne = (publisher: string) => (event: Outgoing) =>
        Effect.flatMap(known(event.id), (existing) =>
          Option.match(existing, {
            onNone: () => insert(publisher, event),
            onSome: (row) => Effect.succeed(row.seq)
          })
        )

      const append = Effect.fn("BusLogRepo.append")(function* (publisher: string, events: ReadonlyArray<Outgoing>) {
        const seqs = yield* sql.withTransaction(Effect.forEach(events, appendOne(publisher)))

        return Math.max(0, ...seqs)
      }, Effect.orDie)

      const after = Effect.fn("BusLogRepo.after")(function* (publisher: string, seq: number, limit: number) {
        return yield* findAfter({ publisher, seq, limit })
      }, Effect.orDie)

      return BusLogRepo.of({ append, after })
    })
  )
}
