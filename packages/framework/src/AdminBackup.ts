import { DateTime, Effect } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type * as Action from "./Action.ts"
import {
  AdminApi,
  AdminStatus,
  AdminTools,
  BackUpNow,
  CreateUser,
  DeleteUser,
  IssueUserToken,
  ListUserTokens,
  ListUsers,
  NotAdmin,
  RenameUser,
  RestoreBackup,
  RevokeUserToken
} from "./AdminBackupContract.ts"
import { UserAdmin } from "./identity/UserAdmin.ts"
import * as Transport from "./Transport.ts"
import { Admins } from "./Admins.ts"
import * as Handler from "./Handler.ts"
import { Snapshots } from "./Snapshot.ts"

const asAdmin = Effect.gen(function* () {
  const actor = yield* Actor
  const admins = yield* Admins

  if (!(yield* admins.check(actor.userId))) return yield* new NotAdmin()
})

export const adminStatus = Handler.make(
  AdminStatus,
  Effect.fnUntraced(function* () {
    const actor = yield* Actor
    const admins = yield* Admins

    return { admin: yield* admins.check(actor.userId) }
  })
)

export const backUpNow = Handler.make(
  BackUpNow,
  Effect.fnUntraced(function* (input: Action.Input<typeof BackUpNow>) {
    yield* asAdmin
    const snapshots = yield* Snapshots
    const now = yield* DateTime.now
    const file = yield* snapshots.take(DateTime.formatIso(now), { readable: input.readable === true })

    return { file }
  })
)

export const restoreBackup = Handler.prepared(
  RestoreBackup,
  () => asAdmin,
  Effect.fnUntraced(function* (input: Action.Input<typeof RestoreBackup>) {
    const snapshots = yield* Snapshots

    return yield* snapshots.restore(input.file)
  })
)

export const listUsers = Handler.make(
  ListUsers,
  Effect.fnUntraced(function* (input: Action.Input<typeof ListUsers>) {
    yield* asAdmin
    const users = yield* Effect.flatMap(UserAdmin, (admin) => admin.listUsers)

    return input.withSuperAdmin === false ? users.filter((user) => !user.superAdmin) : users
  })
)

export const createUser = Handler.make(
  CreateUser,
  Effect.fnUntraced(function* (input: Action.Input<typeof CreateUser>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    return { userId: yield* admin.createUser(input) }
  })
)

export const renameUser = Handler.make(
  RenameUser,
  Effect.fnUntraced(function* (input: Action.Input<typeof RenameUser>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    yield* admin.renameUser(input.userId, input.displayName)
  })
)

export const deleteUser = Handler.make(
  DeleteUser,
  Effect.fnUntraced(function* (input: Action.Input<typeof DeleteUser>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    yield* admin.deleteUser(input.userId)
  })
)

export const listUserTokens = Handler.make(
  ListUserTokens,
  Effect.fnUntraced(function* (input: Action.Input<typeof ListUserTokens>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    return yield* admin.listTokens(input.userId)
  })
)

export const issueUserToken = Handler.make(
  IssueUserToken,
  Effect.fnUntraced(function* (input: Action.Input<typeof IssueUserToken>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    return yield* admin.issueToken(input.userId, input.name)
  })
)

export const revokeUserToken = Handler.make(
  RevokeUserToken,
  Effect.fnUntraced(function* (input: Action.Input<typeof RevokeUserToken>) {
    yield* asAdmin
    const admin = yield* UserAdmin

    yield* admin.revokeToken(input.userId, input.tokenId)
  })
)

export const AdminHandlers = AdminApi.toLayer({
  AdminStatus: adminStatus.run,
  BackUpNow: backUpNow.run,
  RestoreBackup: restoreBackup.run,
  ListUsers: listUsers.run,
  CreateUser: createUser.run,
  RenameUser: renameUser.run,
  DeleteUser: deleteUser.run,
  ListUserTokens: listUserTokens.run,
  IssueUserToken: issueUserToken.run,
  RevokeUserToken: revokeUserToken.run
})

export const AdminToolHandlers = AdminTools.toLayer(
  Effect.all({
    AdminStatus: Transport.tool(adminStatus),
    BackUpNow: Transport.tool(backUpNow),
    RestoreBackup: Transport.tool(restoreBackup),
    ListUsers: Transport.tool(listUsers),
    CreateUser: Transport.tool(createUser),
    RenameUser: Transport.tool(renameUser),
    DeleteUser: Transport.tool(deleteUser),
    ListUserTokens: Transport.tool(listUserTokens),
    IssueUserToken: Transport.tool(issueUserToken),
    RevokeUserToken: Transport.tool(revokeUserToken)
  })
)
