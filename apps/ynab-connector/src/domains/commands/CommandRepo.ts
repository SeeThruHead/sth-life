import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"

export type Assigned = {
  readonly person: string
  readonly commandId: string
  readonly categoryId: string
  readonly month: string
  readonly assigned: number
}

const Key = Schema.Struct({ person: Schema.String, commandId: Schema.String })

const Row = Schema.Struct({ category_id: Schema.String, month: Schema.String, assigned: Schema.Int })

export class CommandRepo extends Context.Service<
  CommandRepo,
  {
    assigned(person: string, commandId: string): Effect.Effect<Option.Option<Assigned>>
    recordAssigned(assigned: Assigned): Effect.Effect<void>
  }
>()("ynab/domains/commands/CommandRepo") {
  static readonly layer: Layer.Layer<CommandRepo, never, SqlClient.SqlClient> = Layer.effect(
    CommandRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findRow = SqlSchema.findOneOption({
        Request: Key,
        Result: Row,
        execute: (key) =>
          sql`SELECT category_id, month, assigned FROM commands_assigned
              WHERE person = ${key.person} AND command_id = ${key.commandId}`
      })

      const assigned = Effect.fn("CommandRepo.assigned")(function* (person: string, commandId: string) {
        const row = yield* findRow({ person, commandId })

        return Option.map(row, (found) => ({
          person,
          commandId,
          categoryId: found.category_id,
          month: found.month,
          assigned: found.assigned
        }))
      }, Effect.orDie)

      const recordAssigned = Effect.fn("CommandRepo.recordAssigned")(function* (entry: Assigned) {
        yield* sql`
          INSERT INTO commands_assigned (person, command_id, category_id, month, assigned)
          VALUES (${entry.person}, ${entry.commandId}, ${entry.categoryId}, ${entry.month}, ${entry.assigned})
          ON CONFLICT (person, command_id) DO NOTHING
        `
      }, Effect.orDie)

      return CommandRepo.of({ assigned, recordAssigned })
    })
  )
}
