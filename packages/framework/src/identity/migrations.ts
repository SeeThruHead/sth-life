import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const identity = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE IF NOT EXISTS identity_users (
      id TEXT PRIMARY KEY,
      subject TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      time_zone TEXT NOT NULL,
      day_cutoff_hour INTEGER NOT NULL DEFAULT 0,
      settings TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )
  `
  yield* sql`
    CREATE TABLE IF NOT EXISTS identity_passwords (
      user_id TEXT PRIMARY KEY REFERENCES identity_users (id),
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `
  yield* sql`
    CREATE TABLE IF NOT EXISTS identity_api_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES identity_users (id),
      name TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      revoked_at TEXT
    )
  `
  yield* sql`
    CREATE TABLE IF NOT EXISTS identity_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES identity_users (id),
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      ended_at TEXT
    )
  `
  const columns = yield* sql<{ readonly name: string }>`SELECT name FROM pragma_table_info('identity_users')`

  if (columns.some((column) => column.name === "day_cutoff_hour")) return

  yield* sql`ALTER TABLE identity_users ADD COLUMN day_cutoff_hour INTEGER NOT NULL DEFAULT 0`
})
