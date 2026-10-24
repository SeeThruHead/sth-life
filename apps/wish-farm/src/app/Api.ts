import { RpcGroup } from "effect/rpc"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "../features/account/contract.ts"

export const Api = RpcGroup.make(GetProfile.rpc, UpdatePreferences.rpc, CreateApiToken.rpc, RevokeApiToken.rpc)
