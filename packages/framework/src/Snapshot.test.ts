import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Ref } from "effect"
import { SqlClient } from "effect/sql"
import { Crypto } from "../test/support.ts"
import * as Database from "./Database.ts"
import { migrations as framework } from "./migrations.ts"
import { Snapshots, layer } from "./Snapshot.ts"
import { formatOf } from "./SnapshotFormat.ts"

const notes = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT, stars INTEGER, weight REAL)`
})

const tags = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`CREATE TABLE tags (name TEXT PRIMARY KEY)`
})

const install = (migrations: Database.Migrations, restarts: Ref.Ref<number>) =>
  layer(
    "notes",
    Ref.update(restarts, (count) => count + 1)
  ).pipe(
    Layer.provideMerge(Database.layer({ filename: ":memory:", migrations: { ...framework, ...migrations } })),
    Layer.provideMerge(Crypto)
  )

const v1 = { "2099010101_notes": notes }
const v2 = { ...v1, "2099010102_tags": tags }

const rowsOf = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  return {
    notes: yield* sql`SELECT * FROM notes ORDER BY id`,
    events: yield* sql`SELECT store_id, seq, name FROM framework_events ORDER BY seq`
  }
})

const filled = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`INSERT INTO notes VALUES ('a', 'say "hi"', 3, 1.5), ('b', NULL, NULL, NULL)`
  yield* sql`
    INSERT INTO framework_events (store_id, seq, parent, name, args, client_id, session_id, recorded_at)
    VALUES ('store', 1, 0, 'v1.Noted', '{}', 'c', 's', '2026-10-24T12:00:00Z')
  `
  yield* sql`INSERT INTO framework_backend (id) VALUES ('before')`
})

const fillAndBackUp = Effect.gen(function* () {
  yield* filled
  const snapshots = yield* Snapshots

  return { file: yield* snapshots.take("2026-10-24T12:00:00Z"), rows: yield* rowsOf }
})

const backupFrom = (migrations: Database.Migrations) =>
  Effect.provide(fillAndBackUp, install(migrations, Ref.makeUnsafe(0)))

describe("snapshots of a whole app", () => {
  it.effect(
    "a backup restored into another install has every row back and a new sync identity, then restarts the app",
    () =>
      Effect.gen(function* () {
        const original = yield* backupFrom(v1)
        const restarts = yield* Ref.make(0)

        const after = yield* Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient
          yield* sql`INSERT INTO notes VALUES ('stale', 'gone after restore', 1, 1)`
          yield* sql`INSERT INTO tags VALUES ('stale')`
          const restored = yield* (yield* Snapshots).restore(original.file)

          return {
            restored,
            rows: yield* rowsOf,
            tags: yield* sql`SELECT * FROM tags`,
            backend: yield* sql`SELECT * FROM framework_backend`
          }
        }).pipe(Effect.provide(install(v2, restarts)))

        assert.deepStrictEqual(after.rows, original.rows)
        assert.deepStrictEqual(after.backend, [])
        assert.deepStrictEqual(after.tags, [])
        assert.deepStrictEqual(after.restored.rows, 4)
        const restartCount = yield* Ref.get(restarts)
        assert.strictEqual(restartCount, 1)
        assert.deepStrictEqual(JSON.parse(original.file).format, "sth-life/notes database")

        const readable = yield* Effect.gen(function* () {
          return yield* (yield* Snapshots).take("2026-10-24T12:00:00Z", { readable: true })
        }).pipe(Effect.provide(install(v1, restarts)))

        assert.include(readable, '\n  "format": "sth-life/notes database"')
      })
  )

  it.effect.each([
    [
      "from a newer version",
      (file: string) => file,
      v1,
      "That backup comes from a newer version of notes; update the app first"
    ],
    [
      "with a table the app doesn't have",
      (file: string) => file.replace('"notes":{', '"jots":{'),
      v2,
      "That backup has a table this version of notes doesn't know: jots"
    ],
    [
      "with a column the app doesn't have",
      (file: string) => file.replace('"columns":["id","body"', '"columns":["id","text"'),
      v2,
      "That backup has a column this version of notes doesn't know: notes.text"
    ],
    ["that isn't a backup", () => "{}", v2, "That file isn't a backup"]
  ] as const)(
    "refuses a backup %s, changing nothing and not restarting",
    Effect.fnUntraced(function* ([, change, target, reason]) {
      const original = yield* backupFrom(v2)
      const restarts = yield* Ref.make(0)

      const outcome = yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        yield* sql`INSERT INTO notes VALUES ('kept', NULL, NULL, NULL)`
        const error = yield* Effect.flip((yield* Snapshots).restore(change(original.file)))

        return { error, rows: yield* sql`SELECT id FROM notes` }
      }).pipe(Effect.provide(install(target, restarts)))

      assert.strictEqual(outcome.error.message, reason)
      assert.deepStrictEqual(outcome.rows, [{ id: "kept" }])
      const restartCount = yield* Ref.get(restarts)
      assert.strictEqual(restartCount, 0)
    })
  )

  it("names the file format after the app, apart from its personal export", () => {
    assert.strictEqual(formatOf("habits").app, "habits database")
  })
})
