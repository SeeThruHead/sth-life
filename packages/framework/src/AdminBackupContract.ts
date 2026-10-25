import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "./Action.ts"
import { BackupUnreadable } from "./Backup.ts"
import { Restored } from "./SnapshotFormat.ts"

export class NotAdmin extends Schema.TaggedError<NotAdmin, { readonly brand: unique symbol }>()("NotAdmin", {}) {
  override get message() {
    return "Only an admin of this app can back it up or restore it"
  }
}

export const AdminStatus = Action.query("AdminStatus", {
  description:
    "Whether you are an admin of this app, named in its ADMINS setting. Only an admin can back up or restore the whole app.",
  input: { about: Schema.optionalKey(Schema.Literal("backups")) },
  success: Schema.Struct({ admin: Schema.Boolean }),
  error: Schema.Never
})

export const BackUpNow = Action.query("BackUpNow", {
  description:
    "Admin only. Back up the whole app as one versioned JSON file: every user with their password hashes, API tokens and sessions, and everyone's data. Treat the file like a password vault. readable lays it out with indentation.",
  input: { readable: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Struct({ file: Schema.String }),
  error: NotAdmin
})

export const RestoreBackup = Action.command("RestoreBackup", {
  description:
    "Admin only. Replace everything in this app (every user, sign-in, token and all data) with a backup made by BackUpNow, then restart the app. Everyone, you included, is signed out unless the backup has their session.",
  input: { file: Schema.String },
  success: Restored,
  error: Schema.Union([NotAdmin, BackupUnreadable])
})

export const AdminApi = RpcGroup.make(AdminStatus.rpc, BackUpNow.rpc, RestoreBackup.rpc)

export const AdminTools = Toolkit.make(AdminStatus.tool, BackUpNow.tool, RestoreBackup.tool)
