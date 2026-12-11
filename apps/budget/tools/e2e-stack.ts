import { BunCrypto, BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Context, Effect, FileSystem, Layer, Option, Ref } from "effect"
import { FetchHttpClient, HttpRouter, HttpServer, HttpServerRequest, HttpServerResponse } from "effect/http"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"

const migrations = withPlatform(own)

import { declaration, version } from "../src/app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import * as Observability from "@sth-life/framework/Observability.ts"
import { TimeTravel } from "@sth-life/framework/TimeTravel.ts"

const ignored = HttpServerResponse.jsonUnsafe({})

const Collector = (batches: Ref.Ref<ReadonlyArray<unknown>>) =>
  HttpRouter.serve(
    Layer.mergeAll(
      HttpRouter.add(
        "POST",
        "/v1/traces",
        Effect.gen(function* () {
          const request = yield* HttpServerRequest.HttpServerRequest
          const batch = yield* request.json

          yield* Ref.update(batches, (received) => [...received, batch])

          return ignored
        })
      ),
      HttpRouter.add("POST", "/v1/logs", Effect.succeed(ignored)),
      HttpRouter.add("POST", "/v1/metrics", Effect.succeed(ignored)),
      HttpRouter.add(
        "GET",
        "/batches",
        Effect.map(Ref.get(batches), (received) => HttpServerResponse.jsonUnsafe(received))
      )
    ),
    { disableLogger: true }
  ).pipe(Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1" })))

const addressOf = (context: Context.Context<HttpServer.HttpServer>) =>
  HttpServer.formatAddress(Context.get(context, HttpServer.HttpServer).address)

const budgetIn = (dataDir: string, collectorUrl: URL) =>
  Life.assemble(declaration, {
    cookie: { secure: false },
    clientRoot: Option.some("dist/client"),
    oidc: Option.none(),
    collector: Option.some(collectorUrl)
  }).pipe(
    Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1" })),
    Layer.provide(
      Snapshot.layer("budget", Effect.void).pipe(
        Layer.provideMerge(Database.layer({ filename: `${dataDir}/budget.db`, migrations }))
      )
    ),
    Layer.provide([BunCrypto.layer, FetchHttpClient.layer]),
    Layer.provide(
      Observability.layer({
        endpoint: Option.some(collectorUrl),
        serviceName: "budget",
        serviceVersion: version,
        tracerExportInterval: "200 millis"
      })
    )
  )

const Stack = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const dataDir = yield* fs.makeTempDirectoryScoped({ prefix: "budget-e2e-" })
  const batches = yield* Ref.make<ReadonlyArray<unknown>>([])
  const collector = yield* Layer.build(Collector(batches))
  const collectorUrl = new URL(addressOf(collector))

  const app = yield* Layer.build(budgetIn(dataDir, collectorUrl))
  const travelDir = yield* fs.makeTempDirectoryScoped({ prefix: "budget-e2e-travel-" })

  const travelling = yield* Layer.build(
    budgetIn(travelDir, collectorUrl).pipe(Layer.provide(TimeTravel.travelling(`${travelDir}/time-travel.json`)))
  )

  yield* Console.log(
    JSON.stringify({ baseUrl: addressOf(app), travelUrl: addressOf(travelling), collectorUrl: collectorUrl.href })
  )

  return yield* Effect.never
})

BunRuntime.runMain(Stack.pipe(Effect.scoped, Effect.provide(BunServices.layer)))
