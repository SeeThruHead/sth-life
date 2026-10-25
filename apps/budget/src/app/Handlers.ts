import { Effect } from "effect"
import { adminStatus, backUpNow, restoreBackup } from "@sth-life/framework/AdminBackup.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "../features/account/handlers.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { Api } from "./Api.ts"
import { Tools } from "./Tools.ts"

export const RpcHandlers = Api.toLayer({
  GetProfile: getProfile.run,
  AdminStatus: adminStatus.run,
  BackUpNow: backUpNow.run,
  RestoreBackup: restoreBackup.run,
  UpdatePreferences: updatePreferences.run,
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run
})

export const ToolHandlers = Tools.toLayer(
  Effect.all({
    GetProfile: Transport.tool(getProfile),
    AdminStatus: Transport.tool(adminStatus),
    BackUpNow: Transport.tool(backUpNow),
    RestoreBackup: Transport.tool(restoreBackup),
    UpdatePreferences: Transport.tool(updatePreferences)
  })
)
