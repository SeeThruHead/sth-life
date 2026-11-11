import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { atNow, Infrastructure } from "../../test/support.ts"
import { ActorResolver } from "../Authentication.ts"
import { ApiTokenId, UserId } from "@sth-life/kernel/Ids.ts"
import { DisplayName, Password, Username } from "./Account.ts"
import { ApiTokenName } from "./ApiToken.ts"
import { Identity } from "./Identity.ts"
import { IdentityRepo } from "./IdentityRepo.ts"
import { Passwords } from "./Passwords.ts"
import { UserAdmin } from "./UserAdmin.ts"

const TestLayer = UserAdmin.layer.pipe(
  Layer.provideMerge(Layer.mergeAll(Identity.layerNoDeps, Identity.actorResolverNoDeps)),
  Layer.provideMerge(IdentityRepo.layer),
  Layer.provide(Passwords.bun),
  Layer.provideMerge(Infrastructure)
)

const guest = {
  username: Username.make("guest"),
  password: Password.make("correct horse battery"),
  displayName: DisplayName.make("Guest")
}

const nobody = UserId.make("01900000-0000-7000-8000-0000000000ff")

const signedInAs = (token: string) => Effect.flatMap(ActorResolver, (resolver) => resolver.fromApiToken(token))

describe("UserAdmin", () => {
  it.effect("bootstraps one super admin whose token signs in, refuses a second, and rotation replaces the token", () =>
    Effect.gen(function* () {
      yield* atNow
      const admin = yield* UserAdmin

      const first = yield* admin.bootstrap(false)
      const again = yield* admin.bootstrap(false).pipe(Effect.flip)
      const second = yield* admin.bootstrap(true)
      const users = yield* admin.listUsers

      assert.strictEqual(again._tag, "SuperAdminExists")
      const secondSignedIn = yield* signedInAs(second)
      assert.isTrue(Option.isSome(secondSignedIn))
      const firstSignedIn = yield* signedInAs(first)
      assert.isTrue(Option.isNone(firstSignedIn))
      assert.deepStrictEqual(
        users.map((user) => [user.displayName, user.superAdmin]),
        [["Super admin", true]]
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rotation needs a super admin to rotate", () =>
    Effect.gen(function* () {
      yield* atNow
      const admin = yield* UserAdmin

      assert.strictEqual((yield* admin.bootstrap(true).pipe(Effect.flip))._tag, "NoSuperAdmin")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("creates, renames and deletes users, and mints and revokes their tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const admin = yield* UserAdmin

      const userId = yield* admin.createUser(guest)
      yield* admin.renameUser(userId, DisplayName.make("Visitor"))
      const issued = yield* admin.issueToken(userId, ApiTokenName.make("claude"))
      const tokens = yield* admin.listTokens(userId)
      yield* admin.revokeToken(userId, issued.token.id)
      const afterRevoke = yield* admin.listTokens(userId)
      const listed = yield* admin.listUsers
      yield* admin.deleteUser(userId)

      assert.deepStrictEqual(
        listed.map((user) => [String(user.displayName), String(user.username), user.superAdmin]),
        [["Visitor", "guest", false]]
      )
      assert.lengthOf(tokens, 1)
      assert.lengthOf(afterRevoke, 0)
      const users = yield* admin.listUsers
      assert.lengthOf(users, 0)
      assert.strictEqual((yield* admin.listTokens(userId).pipe(Effect.flip))._tag, "UserNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("the super admin can't be renamed or deleted, and unknown users and tokens are refused", () =>
    Effect.gen(function* () {
      yield* atNow
      const admin = yield* UserAdmin
      yield* admin.bootstrap(false)
      const operator = (yield* admin.listUsers)[0]?.id ?? nobody

      assert.strictEqual((yield* admin.deleteUser(operator).pipe(Effect.flip))._tag, "SuperAdminProtected")
      assert.strictEqual(
        (yield* admin.renameUser(operator, DisplayName.make("x")).pipe(Effect.flip))._tag,
        "SuperAdminProtected"
      )
      assert.strictEqual((yield* admin.deleteUser(nobody).pipe(Effect.flip))._tag, "UserNotFound")
      assert.strictEqual(
        (yield* admin.issueToken(nobody, ApiTokenName.make("x")).pipe(Effect.flip))._tag,
        "UserNotFound"
      )
      assert.strictEqual(
        (yield* admin.revokeToken(operator, ApiTokenId.make("01900000-0000-7000-8000-0000000000ee")).pipe(Effect.flip))
          ._tag,
        "ApiTokenNotFound"
      )
    }).pipe(Effect.provide(TestLayer))
  )
})
