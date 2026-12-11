import { Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError } from "effect/sql"
import { BackupUnreadable } from "./Backup.ts"
import { formatOf, Rows, summaryOf } from "./SnapshotFormat.ts"
import type { Contents, Restored } from "./SnapshotFormat.ts"

export class Snapshots extends Context.Service<
  Snapshots,
  {
    readonly take: (exportedAt: string, options?: { readonly readable?: boolean }) => Effect.Effect<string>
    readonly restore: (file: string) => Effect.Effect<Restored, BackupUnreadable>
  }
>()("sth-life/framework/Snapshot/Snapshots") {}

const migrationsTable = "effect_sql_migrations"

const renewedOnRestore = ["framework_backend"]

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`

const unreadable = (reason: string) => new BackupUnreadable({ reason })

export const problems = (
  app: string,
  contents: Contents,
  current: { readonly migrations: ReadonlyArray<string>; readonly tables: ReadonlyMap<string, ReadonlyArray<string>> }
): ReadonlyArray<string> => [
  ...contents.migrations
    .filter((migration) => !current.migrations.includes(migration))
    .slice(0, 1)
    .map(() => `That backup comes from a newer version of ${app}; update the app first`),
  ...Object.entries(contents.tables).flatMap(([table, { columns }]) => {
    const known = current.tables.get(table)

    if (known === undefined) return [`That backup has a table this version of ${app} doesn't know: ${table}`]

    return columns
      .filter((column) => !known.includes(column))
      .map((column) => `That backup has a column this version of ${app} doesn't know: ${table}.${column}`)
  })
]

const reading = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  const names = yield* sql<{ readonly name: string }>`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != ${migrationsTable}
    ORDER BY name
  `

  const tables = yield* Effect.forEach(names, ({ name }) =>
    Effect.map(
      sql.unsafe<{ readonly name: string }>(`PRAGMA table_info(${quoted(name)})`),
      (columns) => [name, columns.map((column) => column.name)] as const
    )
  )

  const migrations = yield* sql<{ readonly migration_id: number; readonly name: string }>`
    SELECT migration_id, name FROM ${sql(migrationsTable)} ORDER BY migration_id
  `

  return {
    migrations: migrations.map((row) => `${row.migration_id}_${row.name}`),
    tables: new Map<string, ReadonlyArray<string>>(tables)
  }
})

const dump = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  const current = yield* reading

  const tables = yield* Effect.forEach([...current.tables], ([table, columns]) =>
    Effect.flatMap(sql.unsafe<Readonly<Record<string, unknown>>>(`SELECT * FROM ${quoted(table)}`), (rows) =>
      Effect.map(
        Schema.decodeUnknownEffect(Rows)(rows.map((row) => columns.map((column) => row[column]))),
        (values) => [table, { columns, rows: values }] as const
      )
    )
  )

  return { migrations: current.migrations, tables: Object.fromEntries(tables) }
})

const replace = Effect.fnUntraced(function* (contents: Contents, current: ReadonlyMap<string, ReadonlyArray<string>>) {
  const sql = yield* SqlClient.SqlClient
  yield* sql`PRAGMA defer_foreign_keys = ON`
  yield* Effect.forEach([...current.keys()], (table) => sql.unsafe(`DELETE FROM ${quoted(table)}`), { discard: true })
  yield* Effect.forEach(
    Object.entries(contents.tables).filter(([table]) => !renewedOnRestore.includes(table)),
    ([table, { columns, rows }]) =>
      Effect.forEach(
        rows,
        (row) =>
          sql.unsafe(
            `INSERT INTO ${quoted(table)} (${columns.map(quoted).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
            row
          ),
        { discard: true }
      ),
    { discard: true }
  )
})

export const layer = (app: string, restart: Effect.Effect<void>): Layer.Layer<Snapshots, never, SqlClient.SqlClient> =>
  Layer.effect(
    Snapshots,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      const format = formatOf(app)

      const inTransaction = <A, E>(effect: Effect.Effect<A, E, SqlClient.SqlClient>) =>
        sql
          .withTransaction(effect)
          .pipe(Effect.catchIf(SqlError.isSqlError, Effect.die), Effect.provideService(SqlClient.SqlClient, sql))

      const take = Effect.fn("Snapshots.take")(function* (
        exportedAt: string,
        options?: { readonly readable?: boolean }
      ) {
        const contents = yield* inTransaction(dump).pipe(Effect.orDie)

        return yield* format.write(contents, exportedAt, options)
      })

      const restore = Effect.fn("Snapshots.restore")(function* (file: string) {
        const contents = yield* format.read(file)

        const restored = yield* inTransaction(
          Effect.gen(function* () {
            const current = yield* reading
            const [first] = problems(app, contents, current)

            if (first !== undefined) return yield* unreadable(first)
            yield* replace(contents, current.tables)

            return summaryOf(contents)
          })
        )

        yield* restart

        return restored
      })

      return Snapshots.of({ take, restore })
    })
  )
