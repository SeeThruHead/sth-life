import { Context, Effect } from "effect"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import * as Handler from "../Handler.ts"
import { Identity } from "../identity/Identity.ts"
import type { LogIn, SignUp } from "../identity/Identity.ts"
import type { DisplayName, Subject } from "../identity/Account.ts"

export const NewUser = Context.Reference<(userId: UserId) => Effect.Effect<void>>(
  "sth-life/framework/account/NewUser",
  { defaultValue: () => () => Effect.void }
)

export const signUp = Effect.fn("Account.signUp")(function* (input: SignUp) {
  const identity = yield* Identity
  const welcome = yield* NewUser

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.signUp(input)
      yield* welcome(userId)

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
  const welcome = yield* NewUser

  return yield* Handler.transaction(
    Effect.gen(function* () {
      const userId = yield* identity.provisionUser(input)
      yield* welcome(userId)

      return yield* identity.issueSession(userId)
    })
  )
})

export const logOut = Effect.fn("Account.logOut")(function* (token: string) {
  const identity = yield* Identity

  yield* Handler.transaction(identity.endSession(token))
})
