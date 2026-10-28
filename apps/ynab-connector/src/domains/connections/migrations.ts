import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE connections_people (
      person TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      sealed_token TEXT NOT NULL,
      connected_at TEXT NOT NULL
    )
  `
})
