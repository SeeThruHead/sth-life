import { assert, describe, it } from "@effect/vitest"
import { BunHttpPlatform, BunHttpServer, BunServices } from "@effect/platform-bun"
import { ConfigProvider, Context, Effect, FileSystem, Layer, Option, Redacted, Ref, Schema } from "effect"
import { FetchHttpClient, HttpRouter, HttpServer, HttpServerResponse } from "effect/http"
import { RpcClient, RpcGroup, RpcSerialization } from "effect/rpc"
import type { Rpc } from "effect/rpc"
import { State, makeSchema } from "@livestore/livestore"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { atNow, Infrastructure } from "../test/support.ts"
import { credentials } from "../test/accounts.ts"
import * as Action from "./Action.ts"
import * as Handler from "./Handler.ts"
import { Passwords } from "./identity/Passwords.ts"
import * as Life from "./Life.ts"
import { healthOf } from "./Server.testing.ts"
import * as Snapshot from "./Snapshot.ts"
import { TimeTravel } from "./TimeTravel.ts"
import * as Transport from "./Transport.ts"

const Ping = Action.query("Ping", {
  description: "Answers with one more than it was given.",
  input: { n: Schema.Finite },
  success: Schema.Finite,
  error: Schema.Never
})

const ping = Handler.make(Ping, (input) => Effect.succeed(input.n + 1))

const PingApi = Action.rpcs(Ping)

const PingTools = Action.tools(Ping)

const schema = makeSchema({ events: {}, state: State.SQLite.makeState({ tables: {}, materializers: {} }) })

const sample = {
  name: "sample-app",
  version: "1.2.3",
  migrations: {},
  live: schema,
  api: PingApi,
  handlers: PingApi.toLayer({ Ping: ping.run }),
  tools: PingTools,
  toolHandlers: PingTools.toLayer(Effect.all({ Ping: Transport.tool(ping) })),
  domains: Layer.empty,
  deliverers: Effect.succeed([]),
  jobs: Layer.empty,
  newUserPreferences: Life.standardPreferences
}

const offline: Life.Options = {
  cookie: { secure: true },
  clientRoot: Option.some("test/fixtures/client"),
  oidc: Option.none(),
  collector: Option.none()
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const serverWith = (settings: Life.Options) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const context = yield* Effect.context<Layer.Success<typeof Infrastructure>>()
      const ambient = yield* Effect.context()

      return {
        ambient,
        ...HttpRouter.toWebHandler(
          Life.routes(sample, settings, Passwords.bun).pipe(
            Layer.provide([BunServices.layer, BunHttpPlatform.layer, FetchHttpClient.layer]),
            Layer.provide(Layer.succeedContext(context))
          ),
          { disableLogger: true }
        )
      }
    }),
    ({ dispose }) => Effect.promise(dispose)
  ).pipe(
    Effect.map(
      ({ handler, ambient }): Fetch =>
        (input, init) =>
          handler(new Request(new URL(input, "https://sample.test"), init), ambient)
    )
  )

const Storage = Snapshot.layer("sample-app", Effect.void).pipe(Layer.provideMerge(Infrastructure))

const post = (fetch: Fetch, path: string, body: unknown, cookie = "") =>
  Effect.promise(() =>
    fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify(body)
    })
  )

const rpcAs = <R extends Rpc.Any>(group: RpcGroup.RpcGroup<R>, fetch: Fetch, cookie: string) =>
  RpcClient.make(group).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({ url: "https://sample.test/rpc" }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
      )
    ),
    Effect.provideService(
      FetchHttpClient.Fetch,
      Object.assign(
        (input: URL | RequestInfo, init?: RequestInit) =>
          fetch(input instanceof Request ? input.url : String(input), {
            ...init,
            headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), cookie }
          }),
        { preconnect: globalThis.fetch.preconnect }
      )
    )
  )

describe("an app declared with Life", () => {
  it.effect("serves its actions to a signed-in browser, its tools over MCP, health, and its client", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* serverWith(offline)

      const signedUp = yield* post(fetch, "/auth/signup", credentials)
      const cookie = (signedUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""
      const client = yield* rpcAs(PingApi, fetch, cookie)
      const health = yield* Effect.promise(() => fetch("/healthz"))
      const page = yield* Effect.promise(() => fetch("/somewhere", { headers: { accept: "text/html" } }))
      const asset = yield* Effect.promise(() => fetch("/assets/app-1a2b.js"))
      const mcp = yield* post(fetch, "/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" })

      assert.match(cookie, /^sample_app_session=/)
      const pong = yield* client.Ping({ n: 41 })
      assert.strictEqual(pong, 42)
      const healthBody = yield* Effect.promise(() => health.text())
      assert.strictEqual(healthBody, "ok")
      const pageBody = yield* Effect.promise(() => page.text())
      assert.include(pageBody, "<title>sample</title>")
      assert.strictEqual(asset.headers.get("cache-control"), "public, max-age=31536000, immutable")
      assert.strictEqual(mcp.status, 401)
    }).pipe(Effect.provide(Storage), Effect.scoped)
  )

  it.effect("with Pocket ID, signs in only through it", () =>
    Effect.gen(function* () {
      const fetch = yield* serverWith({
        ...offline,
        clientRoot: Option.none(),
        oidc: Option.some({
          issuer: new URL("https://pocketid.test"),
          clientId: "sample",
          clientSecret: Redacted.make("secret"),
          redirectUri: new URL("https://sample.test/auth/oidc/callback")
        })
      })

      const signUp = yield* post(fetch, "/auth/signup", credentials)
      const page = yield* Effect.promise(() => fetch("/somewhere", { headers: { accept: "text/html" } }))
      const callback = yield* Effect.promise(() => fetch("/auth/oidc/callback?code=x"))

      assert.strictEqual(signUp.status, 403)
      assert.strictEqual(page.status, 404)
      assert.strictEqual(callback.status, 400)
    }).pipe(Effect.provide(Storage), Effect.scoped)
  )

  it.effect("reads where its client is, its cookies, Pocket ID and the collector from the environment", () =>
    Effect.gen(function* () {
      const plain = yield* Life.options.pipe(Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({}))))

      const full = yield* Life.options.pipe(
        Effect.provide(
          ConfigProvider.layer(
            ConfigProvider.fromUnknown({
              CLIENT_DIR: "/app/client",
              SECURE_COOKIES: "true",
              OIDC_ENABLED: "true",
              OIDC_ISSUER: "https://pocketid.test",
              OIDC_CLIENT_ID: "sample",
              OIDC_CLIENT_SECRET: "secret",
              OIDC_REDIRECT_URI: "https://sample.test/auth/oidc/callback",
              OTEL_EXPORTER_OTLP_ENDPOINT: "http://alloy:4318"
            })
          )
        )
      )

      assert.deepStrictEqual(plain.cookie, { secure: false })
      assert.isTrue(Option.isNone(plain.clientRoot) && Option.isNone(plain.oidc) && Option.isNone(plain.collector))
      assert.deepStrictEqual(full.clientRoot, Option.some("/app/client"))
      assert.isTrue(full.cookie.secure)
      assert.strictEqual(Option.map(full.oidc, (oidc) => oidc.clientId).pipe(Option.getOrElse(() => "")), "sample")
      assert.strictEqual(Option.map(full.collector, String).pipe(Option.getOrElse(() => "")), "http://alloy:4318/")
    })
  )

  it.effect("greets each new person through the app's welcome", () =>
    Effect.gen(function* () {
      yield* atNow
      const greeted = yield* Ref.make<ReadonlyArray<UserId>>([])

      const welcomed = {
        ...sample,
        domains: Life.welcome(Effect.succeed((userId: UserId) => Ref.update(greeted, (all) => [...all, userId])))
      }

      const context = yield* Effect.context<Layer.Success<typeof Infrastructure>>()

      const { handler, dispose } = HttpRouter.toWebHandler(
        Life.routes(welcomed, offline, Passwords.bun).pipe(
          Layer.provide([BunServices.layer, BunHttpPlatform.layer, FetchHttpClient.layer]),
          Layer.provide(Layer.succeedContext(context))
        ),
        { disableLogger: true }
      )

      yield* Effect.promise(() =>
        handler(
          new Request("https://sample.test/auth/signup", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(credentials)
          })
        )
      )
      yield* Effect.promise(dispose)

      const greetings = yield* Ref.get(greeted)
      assert.lengthOf(greetings, 1)
    }).pipe(Effect.provide(Storage))
  )

  it.live("becomes a platform definition that boots on a real port from the environment it is given", () =>
    Effect.gen(function* () {
      const definition = Life.app(sample)

      const context = yield* Layer.build(
        definition.layer.pipe(
          Layer.provideMerge(BunHttpServer.layer({ port: 0, hostname: "127.0.0.1" })),
          Layer.provide([BunServices.layer, FetchHttpClient.layer, Storage]),
          Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ SECURE_COOKIES: "true" })))
        )
      )

      const address = HttpServer.formatAddress(Context.get(context, HttpServer.HttpServer).address)
      const health = yield* healthOf(address)

      assert.deepStrictEqual([definition.name, definition.version, definition.migrations], ["sample-app", "1.2.3", {}])
      assert.strictEqual(health, "ok")
    }).pipe(Effect.scoped)
  )

  it.effect("serves the app's internal contract next to its own routes", () =>
    Effect.gen(function* () {
      const context = yield* Effect.context<Layer.Success<typeof Infrastructure>>()

      const { handler, dispose } = HttpRouter.toWebHandler(
        Life.routes(
          { ...sample, internal: HttpRouter.add("GET", "/internal/ping", HttpServerResponse.text("pong")) },
          offline,
          Passwords.bun
        ).pipe(
          Layer.provide([BunServices.layer, BunHttpPlatform.layer, FetchHttpClient.layer]),
          Layer.provide(Layer.succeedContext(context))
        ),
        { disableLogger: true }
      )

      yield* Effect.addFinalizer(() => Effect.promise(dispose))

      const answer = yield* Effect.promise(() =>
        handler(new Request("https://sample.test/internal/ping")).then((response) => response.text())
      )

      assert.strictEqual(answer, "pong")
    }).pipe(Effect.scoped, Effect.provide(Storage))
  )
})

const travelFile = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const folder = yield* fs.makeTempDirectoryScoped()

  return `${folder}/time-travel.json`
})

const statusOf = (response: Response) => response.status

const nowOf = (response: Response) => Effect.promise(() => response.json())

describe("time travel on an app declared with Life", () => {
  it.effect("is not there when the suite isn't travelling", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* serverWith(offline)
      const signedUp = yield* post(fetch, "/auth/signup", credentials)
      const cookie = (signedUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""

      const read = yield* Effect.promise(() => fetch("/time-travel"))
      const travelled = yield* post(fetch, "/time-travel", { to: "2026-10-25" }, cookie)

      assert.deepStrictEqual([read.status, travelled.status], [404, 404])
    }).pipe(Effect.provide(Storage), Effect.scoped)
  )

  it.effect("tells anyone the travelled time and lets a signed-in person travel forward to a day", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile

      const answers = yield* Effect.gen(function* () {
        const fetch = yield* serverWith(offline)
        const signedUp = yield* post(fetch, "/auth/signup", credentials)
        const cookie = (signedUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""

        const clockBefore = yield* Effect.promise(() => fetch("/time-travel"))
        const before = yield* nowOf(clockBefore)
        const anonymousTravel = yield* post(fetch, "/time-travel", { to: "2026-10-25" })
        const signedOut = statusOf(anonymousTravel)
        const travel = yield* post(fetch, "/time-travel", { to: "2026-10-25" }, cookie)
        const travelled = yield* nowOf(travel)
        const backwards = yield* post(fetch, "/time-travel", { to: "2026-10-20" }, cookie)
        const garbled = yield* post(fetch, "/time-travel", { to: "next week" }, cookie)

        const unreadable = yield* Effect.promise(() =>
          fetch("/time-travel", { method: "POST", headers: { "content-type": "application/json", cookie }, body: "{" })
        )

        const pastSessionTravel = yield* post(fetch, "/time-travel", { to: "2027-01-20" }, cookie)
        const pastSessionLife = yield* nowOf(pastSessionTravel)
        const nextDayTravel = yield* post(fetch, "/time-travel", { to: "2027-01-21" }, cookie)
        const stillSignedIn = yield* nowOf(nextDayTravel)

        return {
          before,
          signedOut,
          travelled,
          backwards: [backwards.status, yield* nowOf(backwards)],
          garbled: [garbled.status, yield* nowOf(garbled)],
          unreadable: unreadable.status,
          pastSessionLife,
          stillSignedIn
        }
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.deepStrictEqual(answers, {
        before: { now: "2026-10-18T16:00:00.000Z" },
        signedOut: 401,
        travelled: { now: "2026-10-25T16:00:00.000Z" },
        backwards: [409, { error: "Time travel only goes forward" }],
        garbled: [400, { error: "Send the day to travel to as YYYY-MM-DD" }],
        unreadable: 400,
        pastSessionLife: { now: "2027-01-20T17:00:00.000Z" },
        stillSignedIn: { now: "2027-01-21T17:00:00.000Z" }
      })
    }).pipe(Effect.provide([Storage, BunServices.layer]), Effect.scoped)
  )
})
