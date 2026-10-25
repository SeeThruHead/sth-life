import { BunCrypto, BunHttpServer, BunServices } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Deferred, Effect, Layer, Logger, MutableRef, Option } from "effect"
import { FetchHttpClient, HttpServer } from "effect/http"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"

const migrations = withPlatform(own)
import { declaration, version } from "../src/app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import * as Observability from "@sth-life/framework/Observability.ts"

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
      Snapshot.layer("wish-farm", Effect.void).pipe(
        Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))
      )
    ),
    Layer.provide([BunCrypto.layer, BunServices.layer, FetchHttpClient.layer]),
    Layer.provide(Observability.layer({ endpoint, serviceName: "wish-farm-test", serviceVersion: version }))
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
          const health = yield* Effect.promise(() => fetch(`${url}/healthz`).then((response) => response.text()))
          const signUp = yield* Effect.promise(() =>
            fetch(`${url}/auth/signup`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ username: "shane", password: "correct horse battery", displayName: "Shane" })
            })
          )

          return { health, status: signUp.status }
        })
      )

      assert.deepStrictEqual(results, { health: "ok", status: 204 })
      assert.strictEqual(yield* Deferred.await(otlp.received).pipe(Effect.timeout("5 seconds")), "/v1/traces")
    }).pipe(Effect.scoped)
  )

  it.live("runs without a telemetry collector", () =>
    Effect.gen(function* () {
      const context = yield* Layer.build(boot(Option.none()))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))

      assert.strictEqual(yield* Effect.promise(() => fetch(`${url}/healthz`).then((r) => r.text())), "ok")
    }).pipe(Effect.scoped)
  )
})

describe("server logs", () => {
  it.live("serving requests writes no log lines: traces are the record of what happened", () =>
    Effect.gen(function* () {
      const lines = MutableRef.make<ReadonlyArray<string>>([])
      const recorder = Logger.make(({ message }) => MutableRef.update(lines, (all) => [...all, String(message)]))
      const context = yield* Layer.build(boot(Option.none()).pipe(Layer.provide(Logger.layer([recorder]))))
      const url = yield* baseUrl.pipe(Effect.provideContext(context))
      MutableRef.set(lines, [])

      yield* Effect.promise(() => fetch(`${url}/healthz`).then((response) => response.text()))
      yield* Effect.promise(() => fetch(`${url}/auth/logout`, { method: "POST" }).then((response) => response.text()))

      assert.deepStrictEqual(MutableRef.get(lines), [])
    }).pipe(Effect.scoped)
  )
})
