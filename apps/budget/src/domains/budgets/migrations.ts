import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE budgets_list (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    )
  `
  yield* sql`CREATE INDEX budgets_list_user ON budgets_list (user_id, created_at)`
  yield* sql`
    CREATE TABLE budgets_open (
      user_id TEXT PRIMARY KEY,
      budget_id TEXT NOT NULL
    )
  `
})
