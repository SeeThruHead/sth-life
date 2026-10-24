import { Effect } from "effect"
import { SqlClient } from "effect/sql"

const bus = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE framework_bus_outbox (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      topic TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `
  yield* sql`CREATE TABLE framework_bus_positions (publisher TEXT PRIMARY KEY, seq INTEGER NOT NULL)`
})

export const busMigrations = { "2026102601_framework_bus": bus }

export const migrations = {
  "2026101801_framework_outbox": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE framework_outbox (
        id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        next_attempt_at TEXT,
        attempts INTEGER NOT NULL,
        last_error TEXT,
        delivered_at TEXT
      )
    `
    yield* sql`CREATE INDEX framework_outbox_due ON framework_outbox (next_attempt_at) WHERE delivered_at IS NULL`
  }),
  "2026102020_framework_events": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE framework_events (
        store_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        parent INTEGER NOT NULL,
        name TEXT NOT NULL,
        args TEXT NOT NULL,
        client_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        recorded_at TEXT NOT NULL,
        PRIMARY KEY (store_id, seq)
      )
    `
  }),
  "2026102021_framework_backend": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`CREATE TABLE framework_backend (id TEXT PRIMARY KEY)`
  }),
  ...busMigrations
}
