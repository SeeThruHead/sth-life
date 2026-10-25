import { Toolkit } from "effect/ai"
import { AdminStatus, BackUpNow, RestoreBackup } from "@sth-life/framework/AdminBackupContract.ts"
import { GetProfile, UpdatePreferences } from "../features/account/contract.ts"

export const Tools = Toolkit.make(
  GetProfile.tool,
  AdminStatus.tool,
  BackUpNow.tool,
  RestoreBackup.tool,
  UpdatePreferences.tool
)
