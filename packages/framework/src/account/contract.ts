import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Profile } from "../identity/Account.ts"
import { ApiTokenName, ApiTokenNotFound, ApiTokenSummary, Secret } from "../identity/ApiToken.ts"
import { Preferences, PreferencesPatch } from "../identity/Preferences.ts"
import * as Action from "../Action.ts"
import { ApiTokenId } from "@sth-life/kernel/Ids.ts"

export const ProfileView = Schema.Struct({ profile: Profile, tokens: Schema.Array(ApiTokenSummary) })
export type ProfileView = typeof ProfileView.Type

export const GetProfile = Action.query("GetProfile", {
  description: "Who is signed in, their preferences, and optionally their agent tokens.",
  input: { withTokens: Schema.optionalKey(Schema.Boolean) },
  success: ProfileView,
  error: Schema.Never
})

export const UpdatePreferences = Action.command("UpdatePreferences", {
  description:
    'Change preferences. Only the fields given change: appearance, time zone, dayCutoffHour (the hour a new day starts), and hideFromAgents (when on, every amount and name in an agent\'s answers reads "hidden").',
  input: PreferencesPatch.fields,
  success: Preferences,
  error: Schema.Never
})

export const CreateApiToken = Action.command("CreateApiToken", {
  description:
    "Create a token an agent (Claude Code, Codex, Claude Desktop) uses to call the MCP endpoint. The secret is shown once.",
  input: { name: ApiTokenName },
  success: Schema.Struct({ secret: Secret, token: ApiTokenSummary }),
  error: Schema.Never
})

export const RevokeApiToken = Action.command("RevokeApiToken", {
  description: "Revoke an agent token so it stops working.",
  input: { tokenId: ApiTokenId },
  success: Schema.Void,
  error: ApiTokenNotFound
})

export const TokenApi = RpcGroup.make(CreateApiToken.rpc, RevokeApiToken.rpc)

export const AccountApi = TokenApi.add(GetProfile.rpc, UpdatePreferences.rpc)

export const AccountTools = Toolkit.make(GetProfile.tool, UpdatePreferences.tool)
