import { describe, expect, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Deferred, Effect, FileSystem, Layer, Option } from "effect"
import { FetchHttpClient, HttpRouter, HttpServerResponse } from "effect/http"
import { SqlClient } from "effect/sql"
import * as App from "./App.ts"
import { fetchWhileRunning, freePort, reportAddress } from "./App.testing.ts"

const migrations = {
  "0001_notes": Effect.flatMap(SqlClient.SqlClient, (sql) => sql`CREATE TABLE notes (text TEXT NOT NULL)`)
}

const notes = (address: Deferred.Deferred<string>) =>
  App.make({
    name: "notes",
    version: "1.0.0",
    migrations,
    layer: Layer.mergeAll(
      HttpRouter.serve(
        HttpRouter.add(
          "GET",
          "/count",
          Effect.flatMap(SqlClient.SqlClient, (sql) => sql`SELECT count(*) AS n FROM notes`).pipe(
            Effect.map((rows) => HttpServerResponse.text(String(rows[0]?.["n"]))),
            Effect.orDie
          )
        ),
        { disableLogger: true }
      ),
      reportAddress(address)
    )
  })

describe("an app under the platform", () => {
  it.live("gets its own database in its folder, migrated, and serves on the port it was given", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const folder = yield* fs.makeTempDirectoryScoped()

      const count = yield* fetchWhileRunning(
        (address) => App.layer(notes(address), { port: 0, folder, collector: Option.none() }),
        "/count"
      )

      expect(count).toBe("0")
      expect(yield* fs.exists(`${folder}/notes.db`)).toBe(true)
    }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )

  it.live("running alone, reads its port, folder and collector from the environment", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const folder = yield* fs.makeTempDirectoryScoped()
      const port = yield* freePort
      const environment = ConfigProvider.layer(ConfigProvider.fromUnknown({ PORT: String(port), DATA_DIR: folder }))

      const count = yield* fetchWhileRunning(
        (address) => App.alone(notes(address)).pipe(Layer.provide(environment)),
        "/count"
      )

      expect(count).toBe("0")
    }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )
})
