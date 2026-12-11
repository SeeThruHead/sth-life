import { Context, DateTime, Effect, Layer, Option } from "effect"
import type { ApiTokenId, UserId } from "@sth-life/kernel/Ids.ts"
import type { DisplayName, UsernameTaken } from "./Account.ts"
import type { ApiTokenName, ApiTokenNotFound, ApiTokenSummary, Secret } from "./ApiToken.ts"
import { Identity } from "./Identity.ts"
import type { SignUp } from "./Identity.ts"
import { IdentityRepo } from "./IdentityRepo.ts"
import {
  NoSuperAdmin,
  SuperAdminExists,
  SuperAdminProtected,
  UserNotFound,
  UserView,
  isSuperAdmin,
  superAdminName,
  superAdminSubject,
  superAdminTokenName
} from "./SuperAdmin.ts"

type Issued = { readonly secret: Secret; readonly token: ApiTokenSummary }

export class UserAdmin extends Context.Service<
  UserAdmin,
  {
    bootstrap(rotate: boolean): Effect.Effect<Secret, SuperAdminExists | NoSuperAdmin>
    readonly listUsers: Effect.Effect<ReadonlyArray<UserView>>
    createUser(input: SignUp): Effect.Effect<UserId, UsernameTaken>
    renameUser(userId: UserId, displayName: DisplayName): Effect.Effect<void, UserNotFound | SuperAdminProtected>
    deleteUser(userId: UserId): Effect.Effect<void, UserNotFound | SuperAdminProtected>
    listTokens(userId: UserId): Effect.Effect<ReadonlyArray<ApiTokenSummary>, UserNotFound>
    issueToken(userId: UserId, name: ApiTokenName): Effect.Effect<Issued, UserNotFound>
    revokeToken(userId: UserId, tokenId: ApiTokenId): Effect.Effect<void, UserNotFound | ApiTokenNotFound>
  }
>()("sth-life/framework/identity/UserAdmin") {
  static readonly layer: Layer.Layer<UserAdmin, never, Identity | IdentityRepo> = Layer.effect(
    UserAdmin,
    Effect.gen(function* () {
      const repo = yield* IdentityRepo
      const identity = yield* Identity

      const existing = Effect.map(repo.findUserBySubject(superAdminSubject), (found) =>
        Option.map(found, (user) => user.id)
      ).pipe(Effect.orDie)

      const created = Effect.fnUntraced(function* () {
        const superAdmin = yield* existing

        if (Option.isSome(superAdmin)) return yield* new SuperAdminExists()

        return yield* identity.provisionUser({ subject: superAdminSubject, displayName: superAdminName })
      })

      const rotated = Effect.fnUntraced(function* () {
        const found = yield* existing

        if (Option.isNone(found)) return yield* new NoSuperAdmin()
        const now = yield* DateTime.now
        yield* repo.revokeAllApiTokens(found.value, now).pipe(Effect.orDie)

        return found.value
      })

      const bootstrap = Effect.fn("UserAdmin.bootstrap")(function* (rotate: boolean) {
        const userId = yield* rotate ? rotated() : created()
        const issued = yield* identity.issueApiToken(userId, superAdminTokenName)

        return issued.secret
      })

      const requireUser = Effect.fnUntraced(function* (userId: UserId) {
        const user = yield* repo.findUser(userId).pipe(Effect.orDie)

        if (Option.isNone(user)) return yield* new UserNotFound({ userId })

        return user.value
      })

      const requireOrdinary = Effect.fnUntraced(function* (userId: UserId) {
        const user = yield* requireUser(userId)

        if (isSuperAdmin(user.subject)) return yield* new SuperAdminProtected()
      })

      const listUsers = Effect.map(repo.listUsers.pipe(Effect.orDie), (users) =>
        users.map((user) => ({
          id: user.id,
          displayName: user.displayName,
          username: user.username,
          superAdmin: isSuperAdmin(user.subject)
        }))
      ).pipe(Effect.withSpan("UserAdmin.listUsers"))

      const createUser = Effect.fn("UserAdmin.createUser")(function* (input: SignUp) {
        return yield* identity.signUp(input)
      })

      const renameUser = Effect.fn("UserAdmin.renameUser")(function* (userId: UserId, displayName: DisplayName) {
        yield* requireOrdinary(userId)
        yield* repo.renameUser(userId, displayName).pipe(Effect.orDie)
      })

      const deleteUser = Effect.fn("UserAdmin.deleteUser")(function* (userId: UserId) {
        yield* requireOrdinary(userId)
        yield* repo.deleteUser(userId).pipe(Effect.orDie)
      })

      const listTokens = Effect.fn("UserAdmin.listTokens")(function* (userId: UserId) {
        yield* requireUser(userId)

        return yield* identity.listApiTokens(userId)
      })

      const issueToken = Effect.fn("UserAdmin.issueToken")(function* (userId: UserId, name: ApiTokenName) {
        yield* requireUser(userId)

        return yield* identity.issueApiToken(userId, name)
      })

      const revokeToken = Effect.fn("UserAdmin.revokeToken")(function* (userId: UserId, tokenId: ApiTokenId) {
        yield* requireUser(userId)
        yield* identity.revokeApiToken(userId, tokenId)
      })

      return UserAdmin.of({
        bootstrap,
        listUsers,
        createUser,
        renameUser,
        deleteUser,
        listTokens,
        issueToken,
        revokeToken
      })
    })
  )
}
