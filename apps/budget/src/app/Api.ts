import { RpcGroup } from "effect/rpc"
import { AdminStatus, BackUpNow, RestoreBackup } from "@sth-life/framework/AdminBackupContract.ts"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "../features/account/contract.ts"

export const Api = RpcGroup.make(
  GetProfile.rpc,
  AdminStatus.rpc,
  BackUpNow.rpc,
  RestoreBackup.rpc,
  UpdatePreferences.rpc,
  CreateApiToken.rpc,
  RevokeApiToken.rpc
)
