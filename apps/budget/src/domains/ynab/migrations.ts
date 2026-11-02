import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE ynab_copies (
      user_id TEXT PRIMARY KEY,
      start TEXT NOT NULL,
      started_at TEXT NOT NULL,
      synced_at TEXT,
      plan_name TEXT,
      error TEXT,
      audited_month TEXT,
      differences TEXT
    )
  `
  yield* sql`
    CREATE TABLE ynab_written (
      user_id TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    )
  `
})

export const copyBudget = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`ALTER TABLE ynab_copies ADD COLUMN budget_id TEXT`
})
