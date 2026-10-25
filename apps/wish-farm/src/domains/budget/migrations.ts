import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE budget_connections (
      user_id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      sealed_token TEXT NOT NULL,
      connected_at TEXT NOT NULL
    )
  `
})

export const keepInStep = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`ALTER TABLE budget_connections ADD COLUMN pay_from TEXT`
  yield* sql`ALTER TABLE budget_connections ADD COLUMN keep_in_step INTEGER NOT NULL DEFAULT 0`
  yield* sql`ALTER TABLE budget_connections ADD COLUMN last_sync TEXT`
})
