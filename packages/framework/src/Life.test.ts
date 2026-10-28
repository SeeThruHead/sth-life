import { assert, describe, it } from "@effect/vitest"
import { BunHttpPlatform, BunHttpServer, BunServices } from "@effect/platform-bun"
import { ConfigProvider, Context, Effect, Layer, Option, Redacted, Ref, Schema } from "effect"
import { Toolkit } from "effect/ai"
import {
  FetchHttpClient,
  HttpClient,
  HttpClientResponse,
  HttpRouter,
  HttpServer,
  HttpServerResponse
} from "effect/http"
import { Rpc as RpcMake, RpcClient, RpcGroup, RpcSerialization } from "effect/rpc"
import type { Rpc } from "effect/rpc"
import { State, makeSchema } from "@livestore/livestore"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { atNow, Infrastructure } from "../test/support.ts"
import { credentials } from "../test/accounts.ts"
import * as Action from "./Action.ts"
import * as Handler from "./Handler.ts"
import { Passwords } from "./identity/Passwords.ts"
import * as Life from "./Life.ts"
import * as Slice from "./Slice.ts"
import * as Snapshot from "./Snapshot.ts"
import * as Transport from "./Transport.ts"

const Ping = Action.query("Ping", {
  description: "Answers with one more than it was given.",
  input: { n: Schema.Finite },
  success: Schema.Finite,
  error: Schema.Never
})

const ping = Handler.make(Ping, (input) => Effect.succeed(input.n + 1))

const PingApi = RpcGroup.make(Ping.rpc)

const PingTools = Toolkit.make(Ping.tool)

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

      return HttpRouter.toWebHandler(
        Life.routes(sample, settings, Passwords.bun).pipe(
          Layer.provide([BunServices.layer, BunHttpPlatform.layer, FetchHttpClient.layer]),
          Layer.provide(Layer.succeedContext(context))
        ),
        { disableLogger: true }
      )
    }),
    ({ dispose }) => Effect.promise(dispose)
  ).pipe(
    Effect.map(
      ({ handler }): Fetch =>
        (input, init) =>
          handler(new Request(new URL(input, "https://sample.test"), init))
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

const rpcAs = <R extends Rpc.Any>(
  group: RpcGroup.RpcGroup<R>,
  fetch: Fetch,
  cookie: string,
  url = "https://sample.test/rpc"
) =>
  RpcClient.make(group).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({ url }).pipe(Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]))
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
      assert.strictEqual(yield* client.Ping({ n: 41 }), 42)
      assert.strictEqual(yield* Effect.promise(() => health.text()), "ok")
      assert.include(yield* Effect.promise(() => page.text()), "<title>sample</title>")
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

      assert.lengthOf(yield* Ref.get(greeted), 1)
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
      const health = yield* Effect.promise(() => fetch(`${address}/healthz`))

      assert.deepStrictEqual([definition.name, definition.version, definition.migrations], ["sample-app", "1.2.3", {}])
      assert.strictEqual(yield* Effect.promise(() => health.text()), "ok")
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

  it.effect("carries a signed-in person's calls to a slice the app hosts, naming them, and refuses anyone else", () =>
    Effect.gen(function* () {
      yield* atNow
      const context = yield* Effect.context<Layer.Success<typeof Infrastructure>>()
      const sliceServer = HttpRouter.toWebHandler(
        Slice.serve(
          Whoami,
          Whoami.toLayer({ Who: () => Effect.map(Effect.service(Slice.Caller), (caller) => caller.person) })
        ).pipe(Layer.provide(settings(""))),
        { disableLogger: true }
      )
      yield* Effect.addFinalizer(() => Effect.promise(sliceServer.dispose))
      const toSlice = Layer.succeed(HttpClient.HttpClient)(
        HttpClient.make((request, url) =>
          Effect.promise(async () => {
            const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
            const answer = await sliceServer.handler(
              new Request(url, { method: request.method, headers: request.headers, body })
            )

            return HttpClientResponse.fromWeb(request, answer)
          })
        )
      )
      const hostWith = (peers: string) => {
        const host = HttpRouter.toWebHandler(
          Life.routes({ ...sample, slices: ["rewards"] }, offline, Passwords.bun).pipe(
            Layer.provide([BunServices.layer, BunHttpPlatform.layer, toSlice, settings(peers)]),
            Layer.provide(Layer.succeedContext(context))
          ),
          { disableLogger: true }
        )

        return Effect.as(
          Effect.addFinalizer(() => Effect.promise(host.dispose)),
          (input: string, init?: RequestInit) => host.handler(new Request(new URL(input, "https://sample.test"), init))
        )
      }
      const fetch = yield* hostWith("rewards=http://rewards.test")
      const signedUp = yield* post(fetch, "/auth/signup", credentials)
      const cookie = (signedUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""
      const slice = yield* rpcAs(Whoami, fetch, cookie, "https://sample.test/slices/rewards/rpc")
      const stranger = yield* post(fetch, "/slices/rewards/rpc", {})
      const noFlow = yield* post(yield* hostWith(""), "/slices/rewards/rpc", {}, cookie)
      const direct = yield* Effect.promise(() =>
        sliceServer
          .handler(
            new Request("http://rewards.test/internal/slice", {
              method: "POST",
              headers: { "x-suite-key": "k", "content-type": "application/ndjson" },
              body: `${JSON.stringify({ _tag: "Request", id: "1", tag: "Who", payload: null, headers: [] })}\n`
            })
          )
          .then((response) => response.text())
      )

      assert.strictEqual(yield* slice.Who(), "sample-app/password|shane")
      assert.strictEqual(stranger.status, 401)
      assert.strictEqual(noFlow.status, 503)
      assert.include(direct, "Unauthenticated")
    }).pipe(Effect.scoped, Effect.provide(Storage))
  )
})

const settings = (peers: string) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_INTERNAL_KEY: "k", SUITE_PEERS: peers }))

const Whoami = RpcGroup.make(RpcMake.make("Who", { success: Schema.String })).middleware(Slice.SliceCaller)
