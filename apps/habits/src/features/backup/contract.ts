import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { BackupUnreadable } from "@sth-life/framework/Backup.ts"

export class AccountNotEmpty extends Schema.TaggedError<AccountNotEmpty, { readonly brand: unique symbol }>()(
  "AccountNotEmpty",
  {}
) {
  override get message() {
    return "This account already has habits; your data can only be imported into an account with none"
  }
}

export const Restored = Schema.Struct({
  categories: Schema.Int,
  habits: Schema.Int,
  entries: Schema.Int,
  boards: Schema.Int
})

export const ExportData = Action.query("ExportData", {
  description:
    "Export my data: everything in your habits account (preferences, categories, habits, every tap, undo and slip, dashboards) as a versioned file, as JSON text. It holds no passwords or tokens. readable lays the JSON out with indentation for a person to read.",
  input: { readable: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Struct({ file: Schema.String }),
  error: Schema.Never
})

export const ImportData = Action.command("ImportData", {
  description:
    "Import my data: load a file from ExportData (any format version ever released) into this account. The account must have no habits yet. Returns how much was imported.",
  input: { file: Schema.String },
  success: Restored,
  error: Schema.Union([BackupUnreadable, AccountNotEmpty])
})

export const BackupApi = RpcGroup.make(ExportData.rpc, ImportData.rpc)

export const BackupTools = Toolkit.make(ExportData.tool, ImportData.tool)
