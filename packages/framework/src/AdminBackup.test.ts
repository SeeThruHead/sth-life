import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { ApiTokenId, UserId } from "@sth-life/kernel/Ids.ts"
import { atNow, Infrastructure } from "../test/support.ts"
import {
  adminStatus,
  backUpNow,
  createUser,
  deleteUser,
  issueUserToken,
  listUserTokens,
  listUsers,
  renameUser,
  restoreBackup,
  revokeUserToken
} from "./AdminBackup.ts"
import { DisplayName, Password, Username } from "./identity/Account.ts"
import { ApiTokenName } from "./identity/ApiToken.ts"
import { Identity } from "./identity/Identity.ts"
import { IdentityRepo } from "./identity/IdentityRepo.ts"
import { Passwords } from "./identity/Passwords.ts"
import { UserAdmin } from "./identity/UserAdmin.ts"
import { Admins } from "./Admins.ts"
import { Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"
import * as Snapshot from "./Snapshot.ts"

const admin = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000aa") })
const member = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000bb") })

const issuedId = ApiTokenId.make("01900000-0000-7000-8000-0000000000cc")

const OnlyFirst = Layer.succeed(Admins)(Admins.of({ check: (userId) => Effect.succeed(userId === admin.userId) }))

const Services = Layer.mergeAll(
  Snapshot.layer("notes", Effect.void),
  Outbox.layer([]).pipe(Layer.provide(OutboxRepo.layer)),
  OnlyFirst
).pipe(Layer.provideMerge(Infrastructure))

const as = (actor: typeof admin) => Effect.provideService(Actor, actor)

const WithUsers = UserAdmin.layer.pipe(
  Layer.provideMerge(Identity.layerNoDeps),
  Layer.provideMerge(IdentityRepo.layer),
  Layer.provide(Passwords.bun),
  Layer.provideMerge(Services)
)

describe("admin users and tokens", () => {
  it.effect("an admin creates, lists, renames and deletes users, and mints and revokes their tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const operator = yield* Effect.flatMap(UserAdmin, (users) => users.bootstrap(false))

      const { userId } = yield* createUser
        .run({
          username: Username.make("guest"),
          password: Password.make("correct horse battery"),
          displayName: DisplayName.make("Guest")
        })
        .pipe(as(admin))

      yield* renameUser.run({ userId, displayName: DisplayName.make("Visitor") }).pipe(as(admin))
      const issued = yield* issueUserToken.run({ userId, name: ApiTokenName.make("claude") }).pipe(as(admin))
      const tokens = yield* listUserTokens.run({ userId }).pipe(as(admin))
      yield* revokeUserToken.run({ userId, tokenId: issued.token.id }).pipe(as(admin))
      const everyone = yield* listUsers.run({}).pipe(as(admin))
      const people = yield* listUsers.run({ withSuperAdmin: false }).pipe(as(admin))
      yield* deleteUser.run({ userId }).pipe(as(admin))

      assert.isString(operator)
      assert.lengthOf(tokens, 1)
      assert.deepStrictEqual(
        everyone.map((user) => String(user.displayName)),
        ["Super admin", "Visitor"]
      )
      assert.deepStrictEqual(
        people.map((user) => String(user.displayName)),
        ["Visitor"]
      )
      const listedUsers = yield* listUsers.run({ withSuperAdmin: false }).pipe(as(admin))
      assert.lengthOf(listedUsers, 0)
    }).pipe(Effect.provide(WithUsers))
  )

  it.effect("nobody else may manage users or tokens", () =>
    Effect.gen(function* () {
      const refused = yield* Effect.all([
        Effect.flip(listUsers.run({}).pipe(as(member))),
        Effect.flip(
          createUser
            .run({
              username: Username.make("intruder"),
              password: Password.make("correct horse battery"),
              displayName: DisplayName.make("X")
            })
            .pipe(as(member))
        ),
        Effect.flip(renameUser.run({ userId: admin.userId, displayName: DisplayName.make("X") }).pipe(as(member))),
        Effect.flip(deleteUser.run({ userId: admin.userId }).pipe(as(member))),
        Effect.flip(listUserTokens.run({ userId: admin.userId }).pipe(as(member))),
        Effect.flip(issueUserToken.run({ userId: admin.userId, name: ApiTokenName.make("x") }).pipe(as(member))),
        Effect.flip(revokeUserToken.run({ userId: admin.userId, tokenId: issuedId }).pipe(as(member)))
      ])

      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        Array.from({ length: 7 }, () => "NotAdmin")
      )
    }).pipe(Effect.provide(WithUsers))
  )
})

describe("admin backups", () => {
  it.effect("an admin backs up the whole app and restores it; their status says they may", () =>
    Effect.gen(function* () {
      yield* atNow
      const backup = yield* backUpNow.run({}).pipe(as(admin))
      const restored = yield* restoreBackup.run({ file: backup.file }).pipe(as(admin))
      const readable = yield* backUpNow.run({ readable: true }).pipe(as(admin))

      assert.deepStrictEqual(JSON.parse(backup.file).exportedAt, "2026-10-18T16:00:00.000Z")
      assert.deepStrictEqual(restored.rows, 0)
      assert.include(readable.file, '\n  "format": "sth-life/notes database"')
      const status = yield* adminStatus.run({}).pipe(as(admin))
      assert.deepStrictEqual(status, { admin: true })
    }).pipe(Effect.provide(Services))
  )

  it.effect("anyone else can neither back up nor restore, and is told so", () =>
    Effect.gen(function* () {
      const backup = yield* backUpNow.run({}).pipe(as(admin))
      const refusedBackup = yield* Effect.flip(backUpNow.run({}).pipe(as(member)))
      const refusedRestore = yield* Effect.flip(restoreBackup.run({ file: backup.file }).pipe(as(member)))

      assert.strictEqual(refusedBackup.message, "Only an admin of this app can back it up or restore it")
      assert.strictEqual(refusedRestore._tag, "NotAdmin")
      const status = yield* adminStatus.run({ about: "backups" }).pipe(as(member))
      assert.deepStrictEqual(status, { admin: false })
    }).pipe(Effect.provide(Services))
  )
})
