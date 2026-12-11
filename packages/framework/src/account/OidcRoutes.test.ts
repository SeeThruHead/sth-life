import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { HttpRouter } from "effect/http"
import { SqlClient } from "effect/sql"
import { AccountServices as TestServices, rowCount, someOrFail } from "../../test/accounts.ts"
import { Identity } from "../identity/Identity.ts"
import { ActorResolver, SessionCookie } from "../Authentication.ts"
import { Oidc, OidcError } from "../Oidc.ts"
import { Traces } from "../Traces.ts"
import * as AccountRoutes from "./AccountRoutes.ts"
import * as OidcRoutes from "./OidcRoutes.ts"

const provider = Layer.succeed(
  Oidc,
  Oidc.of({
    begin: Effect.succeed({ state: "login-state", url: "https://pocketid.test/authorize?state=login-state" }),
    complete: (state, url) =>
      state === "login-state" && url.searchParams.get("code") === "valid"
        ? Effect.succeed({ subject: "https://pocketid.test/|shane", displayName: "Shane" })
        : new OidcError({ message: "Invalid login" })
  })
)

const serverWith = (oidc: Layer.Layer<Oidc>) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const context = yield* Effect.context<Identity | SqlClient.SqlClient | SessionCookie>()

      return HttpRouter.toWebHandler(
        Layer.mergeAll(
          OidcRoutes.layer({ secure: true }, new URL("https://wish-farm.test/auth/oidc/callback")),
          AccountRoutes.layer({ secure: true }, false)
        ).pipe(Layer.provide(oidc), Layer.provide(Layer.succeedContext(context))),
        { disableLogger: true }
      )
    }),
    ({ dispose }) => Effect.promise(dispose)
  )

const server = serverWith(provider)

const request = (handler: Awaited<Effect.Success<typeof server>>["handler"], path: string, cookie = "") =>
  Effect.promise(() => handler(new Request(`https://wish-farm.test${path}`, { headers: { cookie } })))

const badProvider = Layer.succeed(
  Oidc,
  Oidc.of({
    begin: new OidcError({ message: "Pocket ID unavailable" }),
    complete: () => Effect.succeed({ subject: "", displayName: "" })
  })
)

describe("Pocket ID routes", () => {
  it.effect("sets a secure browser-bound login cookie and redirects to Pocket ID", () =>
    Effect.gen(function* () {
      const { handler } = yield* server
      const result = yield* request(handler, "/auth/oidc/login")
      assert.strictEqual(result.status, 302)
      assert.strictEqual(result.headers.get("location"), "https://pocketid.test/authorize?state=login-state")
      assert.match(result.headers.get("set-cookie") ?? "", /HttpOnly/)
      assert.match(result.headers.get("set-cookie") ?? "", /SameSite=Lax/)
      assert.match(result.headers.get("set-cookie") ?? "", /Secure/)
      assert.match(result.headers.get("set-cookie") ?? "", /Path=\/auth\/oidc/)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("provisions a fresh account, issues a usable session, and keeps the account on the next login", () =>
    Effect.gen(function* () {
      const { handler } = yield* server
      const resolver = yield* ActorResolver
      const identity = yield* Identity
      const result = yield* request(handler, "/auth/oidc/callback?code=valid", "wish_farm_login=login-state")
      assert.strictEqual(result.status, 302)
      assert.strictEqual(result.headers.get("location"), "/")
      assert.isTrue(
        result.headers
          .getSetCookie()
          .some((value) => value.startsWith("wish_farm_login=;") && value.includes("Path=/auth/oidc"))
      )
      const cookie = result.headers.getSetCookie().find((value) => value.startsWith("wish_farm_session=")) ?? ""
      assert.match(cookie, /HttpOnly/)
      assert.match(cookie, /Secure/)
      assert.match(cookie, /SameSite=Lax/)
      const token = cookie.split(";")[0]?.slice("wish_farm_session=".length) ?? ""
      const userId = yield* resolver.fromSession(token).pipe(Effect.flatMap(someOrFail))
      assert.strictEqual((yield* identity.profile(userId)).username, null)
      yield* request(handler, "/auth/oidc/callback?code=valid", "wish_farm_login=login-state")
      const users = yield* rowCount("identity_users")
      assert.strictEqual(users, 1)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("rejects missing or invalid login state without provisioning users", () =>
    Effect.gen(function* () {
      const { handler } = yield* server
      assert.strictEqual((yield* request(handler, "/auth/oidc/callback?code=valid")).status, 400)

      const absent = yield* Effect.promise(() =>
        handler(new Request("https://wish-farm.test/auth/oidc/callback?code=valid"))
      )

      assert.strictEqual(absent.status, 400)
      assert.strictEqual((yield* request(handler, "/auth/oidc/callback?code=valid", "other=cookie")).status, 400)
      assert.strictEqual((yield* request(handler, "/auth/oidc/callback?code=bad", "wish_farm_login=bad")).status, 400)
      const users = yield* rowCount("identity_users")
      assert.strictEqual(users, 0)

      const denied = yield* Effect.promise(() =>
        handler(new Request("https://wish-farm.test/auth/signup", { method: "POST" }))
      )

      assert.strictEqual(denied.status, 403)
      const resolver = yield* ActorResolver
      const resolved = yield* resolver.fromSession("invalid")
      assert.isTrue(Option.isNone(resolved))
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("explains unavailable providers and invalid profiles without creating a session", () =>
    Effect.gen(function* () {
      const { handler } = yield* serverWith(badProvider)
      const login = yield* request(handler, "/auth/oidc/login")
      assert.strictEqual(login.status, 503)
      const loginBody = yield* Effect.promise(() => login.text())
      assert.strictEqual(loginBody, "Pocket ID unavailable")
      const callback = yield* request(handler, "/auth/oidc/callback?code=valid", "wish_farm_login=state")
      assert.strictEqual(callback.status, 400)
      const callbackBody = yield* Effect.promise(() => callback.text())
      assert.strictEqual(callbackBody, "Pocket ID returned an invalid profile.")
      assert.strictEqual(callback.headers.get("set-cookie"), null)
      const users = yield* rowCount("identity_users")
      assert.strictEqual(users, 0)
    }).pipe(Effect.provide(TestServices))
  )
})

describe("Pocket ID traces", () => {
  it.effect("a login and its callback each leave one span, and the callback's span holds the account work", () =>
    Effect.gen(function* () {
      const traces = yield* Traces
      const { handler } = yield* server

      yield* request(handler, "/auth/oidc/login")
      yield* request(handler, "/auth/oidc/callback?code=valid", "wish_farm_login=login-state")
      const paths = yield* traces.paths

      assert.include(paths, "OidcRoutes.login")
      assert.include(paths, "OidcRoutes.callback")
      assert.include(paths, "OidcRoutes.callback > Account.oidcLogin")
    }).pipe(Effect.provide(TestServices.pipe(Layer.provideMerge(Traces.layer))))
  )

  it.effect("a callback without its login cookie says the login expired", () =>
    Effect.gen(function* () {
      const { handler } = yield* server

      const result = yield* request(handler, "/auth/oidc/callback?code=valid")

      const resultBody = yield* Effect.promise(() => result.text())
      assert.strictEqual(resultBody, "Login expired. Please start again.")
    }).pipe(Effect.provide(TestServices))
  )
})
