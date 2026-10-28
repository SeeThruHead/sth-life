import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE commands_assigned (
      person TEXT NOT NULL,
      command_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      month TEXT NOT NULL,
      assigned INTEGER NOT NULL,
      PRIMARY KEY (person, command_id)
    )
  `
})
