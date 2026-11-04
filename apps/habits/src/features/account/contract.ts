import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import { Preferences, PreferencesPatch, Profile } from "@sth-life/habits-domain/settings/Preferences.ts"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"

export const ProfileView = Schema.Struct({
  profile: Profile,
  today: Day,
  tokens: Schema.Array(ApiTokenSummary)
})
export type ProfileView = typeof ProfileView.Type

export const GetProfile = Action.query("GetProfile", {
  description:
    "Who is signed in, their preferences, today's date in their time zone, and optionally their agent tokens.",
  input: { withTokens: Schema.optionalKey(Schema.Boolean) },
  success: ProfileView,
  error: Schema.Never
})

export const UpdatePreferences = Action.command("UpdatePreferences", {
  description:
    "Change preferences. Only the fields given change: appearance, time zone, the hour a day ends (0 to 6), away mode, the share of targets while away, reminders.",
  input: PreferencesPatch.fields,
  success: Preferences,
  error: Schema.Never
})

export const ProfileApi = RpcGroup.make(GetProfile.rpc, UpdatePreferences.rpc)

export const ProfileTools = Toolkit.make(GetProfile.tool, UpdatePreferences.tool)
