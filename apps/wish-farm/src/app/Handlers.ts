import { Effect } from "effect"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "../features/account/handlers.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { Api } from "./Api.ts"
import { Tools } from "./Tools.ts"

export const RpcHandlers = Api.toLayer({
  GetProfile: getProfile.run,
  UpdatePreferences: updatePreferences.run,
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run
})

export const ToolHandlers = Tools.toLayer(
  Effect.all({
    GetProfile: Transport.tool(getProfile),
    UpdatePreferences: Transport.tool(updatePreferences)
  })
)
