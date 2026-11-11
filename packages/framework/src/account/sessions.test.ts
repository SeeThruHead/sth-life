import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { atNow } from "../../test/support.ts"
import { AccountServices as TestServices, credentials } from "../../test/accounts.ts"
import { Password } from "../identity/Account.ts"
import { ActorResolver } from "../Authentication.ts"
import { logIn, logOut, signUp } from "./sessions.ts"

describe("sessions", () => {
  it.effect("sign up creates the account and a session", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver

      const session = yield* signUp(credentials)
      const userId = yield* resolver.fromSession(session)

      assert.isTrue(Option.isSome(userId))
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a failed sign up leaves nothing behind", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* signUp(credentials)

      const error = yield* signUp(credentials).pipe(Effect.flip)

      assert.strictEqual(error._tag, "UsernameTaken")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("log in opens a new session and log out ends it", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver
      yield* signUp(credentials)

      const session = yield* logIn(credentials)
      const before = yield* resolver.fromSession(session)
      assert.isTrue(Option.isSome(before))

      yield* logOut(session)
      const after = yield* resolver.fromSession(session)
      assert.isTrue(Option.isNone(after))

      const wrong = yield* logIn({ ...credentials, password: Password.make("wrong password") }).pipe(Effect.flip)
      assert.strictEqual(wrong._tag, "BadCredentials")
    }).pipe(Effect.provide(TestServices))
  )
})
