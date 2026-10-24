import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const migrations = {
  "2026102501_budget_connections": Effect.gen(function* () {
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
}
