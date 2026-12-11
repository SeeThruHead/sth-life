import { BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import {
  Console,
  Context,
  Deferred,
  Effect,
  Exit,
  FileSystem,
  Layer,
  Option,
  Queue,
  Ref,
  Schedule,
  Schema,
  Scope,
  Stream
} from "effect"
import { HttpRouter, HttpServer, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ChildProcess } from "effect/process"
import { startsAt } from "../e2e/support/clock.ts"

const clientRoot = "dist/client"

const ignored = HttpServerResponse.jsonUnsafe({})

const Started = Schema.fromJsonString(Schema.Struct({ baseUrl: Schema.String }))

const Collector = (batches: Ref.Ref<ReadonlyArray<unknown>>, restart: (newBuild: boolean) => Effect.Effect<void>) =>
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
      ),
      HttpRouter.add("POST", "/restart", Effect.as(restart(false), ignored)),
      HttpRouter.add("POST", "/deploy", Effect.as(restart(true), ignored))
    ),
    { disableLogger: true }
  ).pipe(Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1", idleTimeout: 120 })))

const addressOf = (context: Context.Context<HttpServer.HttpServer>) =>
  HttpServer.formatAddress(Context.get(context, HttpServer.HttpServer).address)

type Request = { readonly done: Deferred.Deferred<void>; readonly newBuild: boolean }

const Stack = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const dataDir = yield* fs.makeTempDirectoryScoped({ prefix: "habits-e2e-" })
  const batches = yield* Ref.make<ReadonlyArray<unknown>>([])
  const requests = yield* Queue.unbounded<Request>()
  const running = yield* Ref.make(Option.none<Scope.Closeable>())
  const port = yield* Ref.make(0)

  const restart = Effect.fnUntraced(function* (newBuild: boolean) {
    const done = yield* Deferred.make<void>()
    yield* Queue.offer(requests, { done, newBuild })
    yield* Deferred.await(done)
  })

  const collector = yield* Layer.build(Collector(batches, restart))
  const collectorUrl = new URL(addressOf(collector))

  const start = Effect.gen(function* () {
    const scope = yield* Scope.make()
    const appPort = yield* Ref.get(port)

    const child = yield* ChildProcess.make("bun", ["tools/e2e-app.ts"], {
      env: {
        PORT: String(appPort),
        DATA_DIR: dataDir,
        COLLECTOR_URL: collectorUrl.href,
        CLIENT_DIR: clientRoot,
        STARTS_AT: startsAt
      },
      extendEnv: true,
      stderr: "inherit",
      forceKillAfter: "5 seconds"
    }).pipe(Scope.provide(scope))

    const line = yield* child.stdout.pipe(
      Stream.decodeText(),
      Stream.splitLines,
      Stream.filter((text) => text.startsWith("{")),
      Stream.runHead,
      Effect.flatMap((found) => Effect.fromOption(found)),
      Effect.flatMap(Schema.decodeEffect(Started)),
      Effect.onError(() => Scope.close(scope, Exit.void))
    )

    yield* Ref.set(port, Number(new URL(line.baseUrl).port))
    yield* Ref.set(running, Option.some(scope))

    return line.baseUrl
  })

  const stop = Effect.flatMap(Ref.get(running), (scope) =>
    Option.match(scope, { onNone: () => Effect.void, onSome: (open) => Scope.close(open, Exit.void) })
  )

  const nextBuild = Effect.gen(function* () {
    const page = yield* fs.readFileString(`${clientRoot}/index.html`)
    const entry = /src="(\/assets\/[^"]+)\.js"/.exec(page)?.[1]

    if (entry === undefined) return
    const next = `${entry}-next`
    yield* fs.copyFile(`${clientRoot}${entry}.js`, `${clientRoot}${next}.js`)
    yield* fs.writeFileString(`${clientRoot}/index.html`, page.replace(`${entry}.js`, `${next}.js`))
  })

  const baseUrl = yield* start
  yield* Effect.addFinalizer(() => stop)

  yield* Console.log(JSON.stringify({ baseUrl, collectorUrl: collectorUrl.href }))

  const restarted = Effect.gen(function* () {
    const request = yield* Queue.take(requests)
    yield* stop

    if (request.newBuild) yield* nextBuild
    yield* Effect.sleep("2 seconds")
    yield* Effect.retry(start, { times: 5, schedule: Schedule.spaced("1 second") })
    yield* Deferred.succeed(request.done, undefined)
  })

  return yield* Effect.forever(restarted)
})

BunRuntime.runMain(Stack.pipe(Effect.orDie, Effect.scoped, Effect.provide(BunServices.layer)))
