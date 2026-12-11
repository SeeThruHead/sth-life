import { BunHttpPlatform, BunServices } from "@effect/platform-bun"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient, HttpRouter, HttpServerResponse } from "effect/http"
import { RpcClient, RpcSerialization, RpcServer } from "effect/rpc"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import * as Action from "./Action.ts"
import { Authenticated } from "./Auth.ts"
import * as Authentication from "./Authentication.ts"
import * as Private from "./Private.ts"

const shane = UserId.make("01900000-0000-7000-8000-0000000000aa")
const agent = UserId.make("01900000-0000-7000-8000-0000000000bb")

const cookieName = "test_session"

const Cookie = Authentication.SessionCookie.named("test")

const Resolver = Layer.succeed(Authentication.ActorResolver)(
  Authentication.ActorResolver.of({
    fromSession: (token) => Effect.succeed(token === "good-session" ? Option.some(shane) : Option.none()),
    fromApiToken: (token) => Effect.succeed(token === "good-token" ? Option.some(agent) : Option.none()),
    userOf: () => Effect.succeedNone,
    subjectOf: () => Effect.succeedNone
  })
)

const WhoAmI = Action.procedure("WhoAmI", { success: Schema.String }).middleware(Authenticated)

const Group = Action.procedures(WhoAmI)

const Handlers = Group.toLayer({ WhoAmI: () => Effect.map(Actor, (actor) => actor.userId) })

const whoAmI = Effect.map(Actor, (actor) => HttpServerResponse.text(actor.userId))

const hidden = Effect.map(Effect.service(Private.Hidden), (value) => HttpServerResponse.text(String(value)))

const Privacy = Layer.succeed(Authentication.AgentPrivacy)(
  Authentication.AgentPrivacy.of({ hidesFromAgents: (userId) => Effect.succeed(userId === agent) })
)

const Routes = Layer.mergeAll(
  HttpRouter.add("GET", "/private", hidden).pipe(
    Layer.provide(Authentication.bearerMiddleware.layer),
    Layer.provide(Privacy)
  ),
  HttpRouter.add("GET", "/bearer-hidden", hidden).pipe(
    Layer.provide(Layer.fresh(Authentication.bearerMiddleware.layer))
  ),
  HttpRouter.add("GET", "/session-hidden", hidden).pipe(Layer.provide(Authentication.sessionMiddleware.layer)),
  RpcServer.layerHttp({ group: Group, path: "/rpc", protocol: "http" }).pipe(
    Layer.provide([Handlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
  ),
  HttpRouter.add("GET", "/session", whoAmI).pipe(Layer.provide(Authentication.sessionMiddleware.layer)),
  HttpRouter.add("GET", "/quiet", whoAmI).pipe(Layer.provide(Authentication.quietSessionMiddleware.layer)),
  HttpRouter.add("GET", "/bearer", whoAmI).pipe(Layer.provide(Authentication.bearerMiddleware.layer))
).pipe(Layer.provide([Resolver, Cookie]))

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const server = Effect.acquireRelease(
  Effect.sync(() =>
    HttpRouter.toWebHandler(Routes.pipe(Layer.provide([BunServices.layer, BunHttpPlatform.layer])), {
      disableLogger: true
    })
  ),
  ({ dispose }) => Effect.promise(dispose)
).pipe(
  Effect.map(
    ({ handler }): Fetch =>
      (input, init) =>
        handler(new Request(new URL(input, "http://app.test"), init))
  )
)

const call = (fetch: Fetch, headers: Record<string, string>) =>
  RpcClient.make(Group).pipe(
    Effect.flatMap((client) => client.WhoAmI()),
    Effect.provide(
      RpcClient.layerProtocolHttp({ url: "http://app.test/rpc" }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
      )
    ),
    Effect.provideService(
      FetchHttpClient.Fetch,
      Object.assign(
        (input: URL | RequestInfo, init?: RequestInit) =>
          fetch(input instanceof Request ? input.url : String(input), {
            ...init,
            headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), ...headers }
          }),
        { preconnect: globalThis.fetch.preconnect }
      )
    )
  )

const text = (response: Response) => Effect.promise(() => response.text())

const cookie = `${cookieName}=good-session`

describe("Authentication", () => {
  it.effect("RPC calls run as the session's or the bearer token's user, and are refused with neither", () =>
    Effect.gen(function* () {
      const fetch = yield* server

      const bySession = yield* call(fetch, { cookie })
      const byToken = yield* call(fetch, { authorization: "Bearer good-token" })
      const tokenWins = yield* call(fetch, { cookie, authorization: "Bearer good-token" })
      const blank = yield* call(fetch, { authorization: "Bearer " }).pipe(Effect.flip)
      const stranger = yield* call(fetch, { cookie: `${cookieName}=stolen` }).pipe(Effect.flip)
      const nobody = yield* call(fetch, {}).pipe(Effect.flip)
      const otherApp = yield* call(fetch, { cookie: "habits_session=good-session" }).pipe(Effect.flip)

      assert.deepStrictEqual([bySession, byToken, tokenWins], [shane, agent, agent])
      assert.deepStrictEqual(
        [blank._tag, stranger._tag, nobody._tag, otherApp._tag],
        ["Unauthenticated", "Unauthenticated", "Unauthenticated", "Unauthenticated"]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("HTTP routes take a session or token where allowed, and answer 401 otherwise", () =>
    Effect.gen(function* () {
      const fetch = yield* server

      const session = yield* Effect.promise(() => fetch("/session", { headers: { cookie } }))
      const token = yield* Effect.promise(() => fetch("/bearer", { headers: { authorization: "Bearer good-token" } }))
      const cookieOnBearer = yield* Effect.promise(() => fetch("/bearer", { headers: { cookie } }))
      const anonymous = yield* Effect.promise(() => fetch("/session"))

      const sessionUser = yield* text(session)
      assert.strictEqual(sessionUser, shane)
      const tokenUser = yield* text(token)
      assert.strictEqual(tokenUser, agent)
      assert.deepStrictEqual([cookieOnBearer.status, anonymous.status], [401, 401])
    }).pipe(Effect.scoped)
  )

  it.effect(
    "a quiet route answers a signed-out request with 204 and runs nothing, so a page before sign-in logs no error",
    () =>
      Effect.gen(function* () {
        const fetch = yield* server

        const anonymous = yield* Effect.promise(() => fetch("/quiet"))
        const session = yield* Effect.promise(() => fetch("/quiet", { headers: { cookie } }))

        assert.strictEqual(anonymous.status, 204)
        const anonymousUser = yield* text(anonymous)
        assert.strictEqual(anonymousUser, "")
        const sessionUser = yield* text(session)
        assert.strictEqual(sessionUser, shane)
      }).pipe(Effect.scoped)
  )

  it.effect("an agent's request hides amounts only when the app says that person hides them", () =>
    Effect.gen(function* () {
      const fetch = yield* server

      const get = (path: string, headers: Record<string, string>) =>
        Effect.flatMap(
          Effect.promise(() => fetch(path, { headers })),
          text
        )

      const agentHides = yield* get("/private", { authorization: "Bearer good-token" })
      const noSetting = yield* get("/bearer-hidden", { authorization: "Bearer good-token" })
      const browser = yield* get("/session-hidden", { cookie })

      assert.deepStrictEqual([agentHides, noSetting, browser], ["true", "false", "false"])
    }).pipe(Effect.scoped)
  )
})
