import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "./Action.ts"
import { BackupUnreadable } from "./Backup.ts"
import { DisplayName, Password, Username, UsernameTaken } from "./identity/Account.ts"
import { ApiTokenName, ApiTokenNotFound, ApiTokenSummary, Secret } from "./identity/ApiToken.ts"
import { SuperAdminProtected, UserNotFound, UserView } from "./identity/SuperAdmin.ts"
import { Restored } from "./SnapshotFormat.ts"
import { ApiTokenId, UserId } from "@sth-life/kernel/Ids.ts"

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

export const ListUsers = Action.query("ListUsers", {
  description:
    "Admin only. Every user of this app: id, display name, username (null for one who signs in with Pocket ID) and whether it is the operator's super admin. withSuperAdmin: false leaves the super admin out.",
  input: { withSuperAdmin: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Array(UserView),
  error: NotAdmin
})

export const CreateUser = Action.command("CreateUser", {
  description: "Admin only. Create a user who signs in with a username and password. Returns the new user's id.",
  input: { username: Username, password: Password, displayName: DisplayName },
  success: Schema.Struct({ userId: UserId }),
  error: Schema.Union([NotAdmin, UsernameTaken])
})

export const RenameUser = Action.command("RenameUser", {
  description: "Admin only. Change a user's display name.",
  input: { userId: UserId, displayName: DisplayName },
  success: Schema.Void,
  error: Schema.Union([NotAdmin, UserNotFound, SuperAdminProtected])
})

export const DeleteUser = Action.command("DeleteUser", {
  description:
    "Admin only. Delete a user's sign-in: their password, sessions and tokens stop working at once. What they stored in the app stays until a backup is restored without them.",
  input: { userId: UserId },
  success: Schema.Void,
  error: Schema.Union([NotAdmin, UserNotFound, SuperAdminProtected])
})

export const ListUserTokens = Action.query("ListUserTokens", {
  description: "Admin only. A user's agent tokens that still work: id, name and when each was made.",
  input: { userId: UserId },
  success: Schema.Array(ApiTokenSummary),
  error: Schema.Union([NotAdmin, UserNotFound])
})

export const IssueUserToken = Action.command("IssueUserToken", {
  description:
    "Admin only. Mint an agent token that acts as the given user, with that user's rights only. The secret is returned once.",
  input: { userId: UserId, name: ApiTokenName },
  success: Schema.Struct({ secret: Secret, token: ApiTokenSummary }),
  error: Schema.Union([NotAdmin, UserNotFound])
})

export const RevokeUserToken = Action.command("RevokeUserToken", {
  description: "Admin only. Revoke one of a user's agent tokens so it stops working.",
  input: { userId: UserId, tokenId: ApiTokenId },
  success: Schema.Void,
  error: Schema.Union([NotAdmin, UserNotFound, ApiTokenNotFound])
})

export const AdminApi = RpcGroup.make(
  AdminStatus.rpc,
  BackUpNow.rpc,
  RestoreBackup.rpc,
  ListUsers.rpc,
  CreateUser.rpc,
  RenameUser.rpc,
  DeleteUser.rpc,
  ListUserTokens.rpc,
  IssueUserToken.rpc,
  RevokeUserToken.rpc
)

export const AdminTools = Toolkit.make(
  AdminStatus.tool,
  BackUpNow.tool,
  RestoreBackup.tool,
  ListUsers.tool,
  CreateUser.tool,
  RenameUser.tool,
  DeleteUser.tool,
  ListUserTokens.tool,
  IssueUserToken.tool,
  RevokeUserToken.tool
)
