import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"
import { Person } from "@sth-life/framework/Internal.ts"

export const Stored = Schema.Struct({
  planId: Schema.String,
  planName: Schema.String,
  sealedToken: Schema.String,
  connectedAt: Schema.String
})

export type Stored = typeof Stored.Type

const Row = Schema.Struct({
  plan_id: Schema.String,
  plan_name: Schema.String,
  sealed_token: Schema.String,
  connected_at: Schema.String
})

export class ConnectionRepo extends Context.Service<
  ConnectionRepo,
  {
    find(person: Person): Effect.Effect<Option.Option<Stored>>
    save(person: Person, stored: Stored): Effect.Effect<void>
    remove(person: Person): Effect.Effect<void>
  }
>()("ynab/domains/connections/ConnectionRepo") {
  static readonly layer: Layer.Layer<ConnectionRepo, never, SqlClient.SqlClient> = Layer.effect(
    ConnectionRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findRow = SqlSchema.findOneOption({
        Request: Person,
        Result: Row,
        execute: (person) => sql`SELECT * FROM connections_people WHERE person = ${person}`
      })

      const find = Effect.fn("ConnectionRepo.find")(function* (person: Person) {
        const row = yield* findRow(person)

        return Option.map(row, (found) => ({
          planId: found.plan_id,
          planName: found.plan_name,
          sealedToken: found.sealed_token,
          connectedAt: found.connected_at
        }))
      }, Effect.orDie)

      const save = Effect.fn("ConnectionRepo.save")(function* (person: Person, stored: Stored) {
        yield* sql`
          INSERT INTO connections_people (person, plan_id, plan_name, sealed_token, connected_at)
          VALUES (${person}, ${stored.planId}, ${stored.planName}, ${stored.sealedToken}, ${stored.connectedAt})
          ON CONFLICT (person) DO UPDATE SET
            plan_id = excluded.plan_id,
            plan_name = excluded.plan_name,
            sealed_token = excluded.sealed_token,
            connected_at = excluded.connected_at
        `
      }, Effect.orDie)

      const remove = Effect.fn("ConnectionRepo.remove")(function* (person: Person) {
        yield* sql`DELETE FROM connections_people WHERE person = ${person}`
      }, Effect.orDie)

      return ConnectionRepo.of({ find, save, remove })
    })
  )
}
