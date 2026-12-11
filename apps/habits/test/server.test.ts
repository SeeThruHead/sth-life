import { BunCrypto, BunHttpServer, BunServices } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Deferred, Duration, Effect, Layer, Option, Schedule } from "effect"
import { FetchHttpClient, HttpServer } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import { SqlClient } from "effect/sql"
import { Api } from "../src/app/Api.ts"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"

const migrations = withPlatform(own)

import { declaration, version } from "../src/app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import { Publisher } from "@sth-life/framework/Publisher.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import * as Observability from "@sth-life/framework/Observability.ts"
import { healthOf, signUp } from "@sth-life/framework/Server.testing.ts"
import { browserAt } from "./support.ts"

const shane = { username: "shane", password: "correct horse battery", displayName: "Shane" }

const collector = Effect.acquireRelease(
  Effect.gen(function* () {
    const received = yield* Deferred.make<string>()

    const server = Bun.serve({
      port: 0,
      fetch: async (request) => {
        const path = new URL(request.url).pathname
        await request.text()

        if (path === "/v1/traces") Deferred.doneUnsafe(received, Effect.succeed(path))

        return new Response("{}", { headers: { "content-type": "application/json" } })
      }
    })

    return { url: new URL(`http://127.0.0.1:${server.port}`), received, server }
  }),
  ({ server }) => Effect.promise(() => server.stop(true))
)

const boot = (endpoint: Option.Option<URL>) =>
  Life.assemble(declaration, {
    cookie: { secure: false },
    clientRoot: Option.none(),
    oidc: Option.none(),
    collector: Option.none()
  }).pipe(
    Layer.provideMerge(BunHttpServer.layer({ port: 0 })),
    Layer.provideMerge(
      Layer.mergeAll(Snapshot.layer("habits", Effect.void), Publisher.layer.pipe(Layer.provide(BusRepo.layer))).pipe(
        Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))
      )
    ),
    Layer.provide([BunCrypto.layer, BunServices.layer, FetchHttpClient.layer]),
    Layer.provide(Observability.layer({ endpoint, serviceName: "habits-test", serviceVersion: version }))
  )

const baseUrl = Effect.map(HttpServer.HttpServer, (server) => HttpServer.formatAddress(server.address))

describe("server", () => {
  it.live("boots on a real port, migrates, signs a user up and flushes traces to the collector on shutdown", () =>
    Effect.gen(function* () {
      const otlp = yield* collector

      const results = yield* Effect.scoped(
        Effect.gen(function* () {
          const context = yield* Layer.build(boot(Option.some(otlp.url)))
          const url = yield* baseUrl.pipe(Effect.provideContext(context))
          const health = yield* healthOf(url)
          const signedUp = yield* signUp(url, shane)

          return { health, status: signedUp.status }
        })
      )

      assert.deepStrictEqual(results, { health: "ok", status: 204 })
      const receivedPath = yield* Deferred.await(otlp.received).pipe(Effect.timeout("5 seconds"))
      assert.strictEqual(receivedPath, "/v1/traces")
    }).pipe(Effect.scoped)
  )

  it.live("runs without a telemetry collector", () =>
    Effect.gen(function* () {
      const context = yield* Layer.build(boot(Option.none()))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))

      const health = yield* healthOf(url)

      assert.strictEqual(health, "ok")
    }).pipe(Effect.scoped)
  )

  it.live("delivers a command's notification right after it commits, not on the next sweep", () =>
    Effect.gen(function* () {
      const context = yield* Layer.build(boot(Option.none()))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))
      const signedUp = yield* signUp(url, shane)
      const cookie = (signedUp.headers["set-cookie"] ?? "").split(";")[0] ?? ""

      const client = yield* RpcClient.make(Api).pipe(
        Effect.provide(
          RpcClient.layerProtocolHttp({ url: `${url}/rpc` }).pipe(
            Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
            Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { headers: { cookie } }))
          )
        )
      )

      const phoneBrowser = yield* browserAt("https://127.0.0.1:9/push")
      yield* client.EnablePush(phoneBrowser)
      yield* client.SendTestNotification({})

      const attempted = yield* Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const rows = yield* sql<{ readonly attempts: number }>`SELECT attempts FROM framework_outbox`

        return rows.every((row) => row.attempts > 0)
      }).pipe(
        Effect.provideContext(context),
        Effect.repeat({ until: (done) => done, schedule: Schedule.spaced(Duration.millis(50)), times: 40 })
      )

      assert.isTrue(attempted)
    }).pipe(Effect.scoped)
  )
})
