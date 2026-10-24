import { Schema } from "effect"
import * as Action from "@sth-life/framework/Action.ts"
import { BackupUnreadable } from "@sth-life/framework/Backup.ts"

export class AccountNotEmpty extends Schema.TaggedError<AccountNotEmpty, { readonly brand: unique symbol }>()(
  "AccountNotEmpty",
  {}
) {
  override get message() {
    return "This account already has habits; a backup can only be restored into an empty account"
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
    "Export everything in your habits account (preferences, categories, habits, every tap, undo and slip, dashboards) as a versioned backup file, as JSON text. readable lays the JSON out with indentation for a person to read.",
  input: { readable: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Struct({ file: Schema.String }),
  error: Schema.Never
})

export const ImportData = Action.command("ImportData", {
  description:
    "Restore a habits backup file (any format version ever released) into this account. The account must have no habits yet. Returns how much was restored.",
  input: { file: Schema.String },
  success: Restored,
  error: Schema.Union([BackupUnreadable, AccountNotEmpty])
})
