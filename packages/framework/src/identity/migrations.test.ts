import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import * as Database from "../Database.ts"
import { identity } from "./migrations.ts"

const columnsOf = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly name: string }>`SELECT name FROM pragma_table_info(${table})`

  return rows.map((row) => row.name)
})

const empty = Database.layer({ filename: ":memory:", migrations: {} })

describe("identity migration", () => {
  it.effect("creates the identity tables in a new app's database", () =>
    Effect.gen(function* () {
      yield* identity

      const userColumns = yield* columnsOf("identity_users")
      assert.include(userColumns, "day_cutoff_hour")
      const passwordColumns = yield* columnsOf("identity_passwords")
      assert.include(passwordColumns, "password_hash")
      const apiTokenColumns = yield* columnsOf("identity_api_tokens")
      assert.include(apiTokenColumns, "revoked_at")
      const sessionColumns = yield* columnsOf("identity_sessions")
      assert.include(sessionColumns, "expires_at")
    }).pipe(Effect.provide(empty))
  )

  it.effect("gives an app that made its own users table the day cutoff, keeping every row, and can run again", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* sql`
        CREATE TABLE identity_users (
          id TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
          time_zone TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
        )
      `
      yield* sql`INSERT INTO identity_users VALUES ('u', 'pocket-id|s', 'Shane', 'America/Toronto', '{}', '2026-10-24')`

      yield* identity
      yield* identity

      const rows = yield* sql<{ readonly display_name: string; readonly day_cutoff_hour: number }>`
        SELECT display_name, day_cutoff_hour FROM identity_users
      `

      assert.deepStrictEqual(rows, [{ display_name: "Shane", day_cutoff_hour: 0 }])
    }).pipe(Effect.provide(empty))
  )
})
