import { describe, expect, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Context, Deferred, Effect, Exit, FileSystem, Layer, Option, Ref } from "effect"
import { FetchHttpClient, HttpClient, HttpRouter, HttpServerResponse } from "effect/http"
import { SqlClient } from "effect/sql"
import * as App from "./App.ts"
import * as BusLog from "./BusLog.ts"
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

class Marker extends Context.Service<Marker, string>()("platform/test/Marker") {}

const asking = (address: Deferred.Deferred<string>) =>
  App.optional(
    App.make({
      name: "asking",
      version: "1.0.0",
      migrations: {},
      layer: Layer.mergeAll(
        HttpRouter.serve(
          HttpRouter.add(
            "GET",
            "/marker",
            Effect.map(Effect.serviceOption(Marker), (found) =>
              HttpServerResponse.text(Option.getOrElse(found, () => "none"))
            )
          ),
          { disableLogger: true }
        ),
        reportAddress(address)
      )
    }),
    "rewards",
    Layer.succeed(Marker, "provided")
  )

const markerWith = (peers: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const folder = yield* fs.makeTempDirectoryScoped()

    return yield* fetchWhileRunning(
      (address) =>
        App.layer(asking(address), { port: 0, folder, collector: Option.none(), restart: Effect.void }).pipe(
          Layer.provide([
            BusLog.layer(`${folder}/bus.db`),
            ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_PEERS: peers }))
          ])
        ),
      "/marker"
    )
  }).pipe(Effect.scoped)

describe("an optional dependency", () => {
  it.live("is in an app's layer graph only when the unit that provides it runs in the suite", () =>
    Effect.gen(function* () {
      expect([
        yield* markerWith("rewards=http://127.0.0.1:3005"),
        yield* markerWith("ynab=http://127.0.0.1:3004")
      ]).toEqual(["provided", "none"])
    }).pipe(Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )
})

describe("an app under the platform", () => {
  it.live("gets its own database in its folder, migrated, and serves on the port it was given", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const folder = yield* fs.makeTempDirectoryScoped()

      const count = yield* fetchWhileRunning(
        (address) =>
          App.layer(notes(address), { port: 0, folder, collector: Option.none(), restart: Effect.void }).pipe(
            Layer.provide(BusLog.layer(`${folder}/bus.db`))
          ),
        "/count"
      )

      expect(count).toBe("0")
      const exists = yield* fs.exists(`${folder}/notes.db`)
      expect(exists).toBe(true)
    }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )

  it.live("running alone, reads its port, folder and collector from the environment", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const folder = yield* fs.makeTempDirectoryScoped()
      const port = yield* freePort
      const environment = ConfigProvider.layer(ConfigProvider.fromUnknown({ PORT: String(port), DATA_DIR: folder }))

      const address = yield* Deferred.make<string>()
      yield* Effect.forkScoped(App.serve(notes(address)).pipe(Effect.provide(environment)))
      const base = yield* Deferred.await(address)
      const count = yield* HttpClient.get(`${base}/count`).pipe(Effect.flatMap((response) => response.text))

      expect(count).toBe("0")
    }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )

  it.live("is given a file system limited to its own folder and an HTTP client", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const folder = yield* fs.makeTempDirectoryScoped()
      const seen = yield* Deferred.make<string>()
      const probe = App.make({
        name: "probe",
        version: "1.0.0",
        migrations: {},
        layer: Layer.effectDiscard(
          Effect.gen(function* () {
            const own = yield* FileSystem.FileSystem
            yield* HttpClient.HttpClient
            yield* own.writeFileString(`${folder}/mine.txt`, "mine")
            const outside = yield* Effect.exit(own.readFileString(`${folder}/../theirs.txt`))
            yield* Deferred.succeed(seen, Exit.isFailure(outside) ? "refused" : "allowed")
          })
        )
      })

      yield* Effect.forkScoped(
        Layer.launch(
          App.layer(probe, { port: 0, folder, collector: Option.none(), restart: Effect.void }).pipe(
            Layer.provide(BusLog.layer(`${folder}/bus.db`))
          )
        )
      )

      const refusal = yield* Deferred.await(seen)
      expect(refusal).toBe("refused")
      const contents = yield* fs.readFileString(`${folder}/mine.txt`)
      expect(contents).toBe("mine")
    }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )

  it.live("an app that asks to restart is stopped and started again", () =>
    Effect.gen(function* () {
      const starts = yield* Ref.make(0)
      const again = yield* Deferred.make<number>()
      yield* Effect.forkScoped(
        App.restarting(
          Effect.fnUntraced(function* (restart) {
            const count = yield* Ref.updateAndGet(starts, (n) => n + 1)
            if (count === 1) yield* restart
            if (count === 2) yield* Deferred.succeed(again, count)

            return yield* Effect.never
          }),
          "10 millis"
        )
      )

      const attempts = yield* Deferred.await(again)
      expect(attempts).toBe(2)
    }).pipe(Effect.scoped)
  )
})
