import { DateTime, Effect } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type * as Action from "./Action.ts"
import { AdminApi, AdminStatus, AdminTools, BackUpNow, NotAdmin, RestoreBackup } from "./AdminBackupContract.ts"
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
    const file = yield* snapshots.take(DateTime.formatIso(yield* DateTime.now), { readable: input.readable === true })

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

export const AdminHandlers = AdminApi.toLayer({
  AdminStatus: adminStatus.run,
  BackUpNow: backUpNow.run,
  RestoreBackup: restoreBackup.run
})

export const AdminToolHandlers = AdminTools.toLayer(
  Effect.all({
    AdminStatus: Transport.tool(adminStatus),
    BackUpNow: Transport.tool(backUpNow),
    RestoreBackup: Transport.tool(restoreBackup)
  })
)
