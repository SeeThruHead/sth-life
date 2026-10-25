import { Effect } from "effect"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import type { LogIn, SignUp } from "@sth-life/framework/identity/Identity.ts"
import type { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import * as Handler from "@sth-life/framework/Handler.ts"

export const signUp = Effect.fn("Account.signUp")(function* (input: SignUp) {
  const identity = yield* Identity

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.signUp(input)

      return yield* identity.issueSession(userId)
    })
  )
})

export const logIn = Effect.fn("Account.logIn")(function* (input: LogIn) {
  const identity = yield* Identity

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.logIn(input)

      return yield* identity.issueSession(userId)
    })
  )
})

export const oidcLogin = Effect.fn("Account.oidcLogin")(function* (input: {
  readonly subject: Subject
  readonly displayName: DisplayName
}) {
  const identity = yield* Identity

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.provisionUser(input)

      return yield* identity.issueSession(userId)
    })
  )
})

export const logOut = Effect.fn("Account.logOut")(function* (token: string) {
  const identity = yield* Identity

  yield* Handler.transaction(identity.endSession(token))
})
