import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, Ref } from "effect"
import { HttpRouter } from "effect/http"
import { SqlClient } from "effect/sql"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { atNow } from "../../test/support.ts"
import { AccountServices, credentials } from "../../test/accounts.ts"
import { ActorResolver, SessionCookie } from "../Authentication.ts"
import { Identity } from "../identity/Identity.ts"
import * as AccountRoutes from "./AccountRoutes.ts"
import { NewUser } from "./sessions.ts"

const serverWith = (passwordLogin: boolean) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const context = yield* Effect.context<Identity | SqlClient.SqlClient | SessionCookie>()

      return HttpRouter.toWebHandler(
        AccountRoutes.layer({ secure: true }, passwordLogin).pipe(Layer.provide(Layer.succeedContext(context))),
        { disableLogger: true }
      )
    }),
    ({ dispose }) => Effect.promise(dispose)
  )

const post = (handler: (request: Request) => Promise<Response>, path: string, body: unknown, cookie = "") =>
  Effect.promise(() =>
    handler(
      new Request(`https://wish-farm.test${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(body)
      })
    )
  )

const tokenFrom = (response: Response) =>
  (response.headers.get("set-cookie") ?? "").split(";")[0]?.slice("wish_farm_session=".length) ?? ""

describe("account routes", () => {
  it.effect("sign up, log out and log back in with a strict, http-only cookie named after the app", () =>
    Effect.gen(function* () {
      yield* atNow
      const { handler } = yield* serverWith(true)
      const resolver = yield* ActorResolver

      const signedUp = yield* post(handler, "/auth/signup", credentials)
      const header = signedUp.headers.get("set-cookie") ?? ""
      const token = tokenFrom(signedUp)
      assert.strictEqual(signedUp.status, 204)
      assert.match(header, /^wish_farm_session=/)
      assert.match(header, /HttpOnly/i)
      assert.match(header, /SameSite=Strict/i)
      assert.match(header, /Secure/i)
      const signedIn = yield* resolver.fromSession(token)
      assert.isTrue(Option.isSome(signedIn))

      const loggedOut = yield* post(handler, "/auth/logout", {}, `wish_farm_session=${token}`)
      assert.strictEqual(loggedOut.status, 204)
      assert.match(loggedOut.headers.get("set-cookie") ?? "", /^wish_farm_session=;/)
      const afterLogOut = yield* resolver.fromSession(token)
      assert.isTrue(Option.isNone(afterLogOut))

      const loggedIn = yield* post(handler, "/auth/login", { username: "shane", password: "correct horse battery" })
      assert.strictEqual(loggedIn.status, 204)
      const afterLogIn = yield* resolver.fromSession(tokenFrom(loggedIn))
      assert.isTrue(Option.isSome(afterLogIn))
    }).pipe(Effect.provide(AccountServices))
  )

  it.effect("explain sign up and log in failures", () =>
    Effect.gen(function* () {
      yield* atNow
      const { handler } = yield* serverWith(true)
      yield* post(handler, "/auth/signup", credentials)

      const taken = yield* post(handler, "/auth/signup", credentials)
      const invalid = yield* post(handler, "/auth/signup", { ...credentials, username: "No Spaces" })
      const wrong = yield* post(handler, "/auth/login", { username: "shane", password: "wrong password" })
      const malformed = yield* post(handler, "/auth/login", { username: "" })
      const anonymous = yield* post(handler, "/auth/logout", {})

      assert.strictEqual(taken.status, 409)
      const takenBody = yield* Effect.promise(() => taken.text())
      assert.include(takenBody, "already taken")
      assert.strictEqual(invalid.status, 400)
      assert.strictEqual(wrong.status, 401)
      assert.strictEqual(malformed.status, 401)
      const malformedBody = yield* Effect.promise(() => malformed.text())
      assert.include(malformedBody, "That username and password don't match")
      assert.strictEqual(anonymous.status, 204)
    }).pipe(Effect.provide(AccountServices))
  )

  it.effect("with Pocket ID only, password sign up and log in are refused", () =>
    Effect.gen(function* () {
      yield* atNow
      const { handler } = yield* serverWith(false)

      const signUp = yield* post(handler, "/auth/signup", credentials)
      const logIn = yield* post(handler, "/auth/login", { username: "shane", password: "correct horse battery" })

      assert.strictEqual(signUp.status, 403)
      assert.strictEqual(logIn.status, 403)
      const logInBody = yield* Effect.promise(() => logIn.text())
      assert.include(logInBody, "Pocket ID")
    }).pipe(Effect.provide(AccountServices))
  )

  it.effect("an app greets each new person inside the sign-up, and a failed sign-up greets nobody", () =>
    Effect.gen(function* () {
      yield* atNow
      const greeted = yield* Ref.make<ReadonlyArray<UserId>>([])

      const { handler } = yield* serverWith(true).pipe(
        Effect.provideService(NewUser, (userId) => Ref.update(greeted, (all) => [...all, userId]))
      )

      yield* post(handler, "/auth/signup", credentials)
      yield* post(handler, "/auth/signup", credentials)

      const greetings = yield* Ref.get(greeted)
      assert.lengthOf(greetings, 1)
    }).pipe(Effect.provide(AccountServices))
  )

  it.effect("each app's cookies carry its name", () =>
    Effect.gen(function* () {
      const cookies = yield* SessionCookie

      assert.deepStrictEqual(cookies, { name: "wish_farm_session", loginAttempt: "wish_farm_login" })
    }).pipe(Effect.provide(SessionCookie.named("wish-farm")))
  )
})
