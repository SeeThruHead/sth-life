import { Context, Effect, Schema } from "effect"
import { DayCutoffHour, TimeZoneName } from "@sth-life/kernel/Day.ts"
import { Appearance, defaultAppearance } from "../Appearance.ts"

export const Preferences = Schema.Struct({
  timeZone: TimeZoneName,
  dayCutoffHour: DayCutoffHour,
  appearance: Appearance,
  hideFromAgents: Schema.Boolean
})

export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = {
  timeZone: TimeZoneName.make("America/Toronto"),
  dayCutoffHour: DayCutoffHour.make(0),
  appearance: defaultAppearance,
  hideFromAgents: false
}

export const NewUserPreferences = Context.Reference<Preferences>("sth-life/framework/identity/NewUserPreferences", {
  defaultValue: () => defaultPreferences
})

export const StoredSettings = Schema.Struct({
  appearance: Appearance.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultPreferences.appearance))),
  hideFromAgents: Schema.Boolean.pipe(
    Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultPreferences.hideFromAgents))
  )
})

export const PreferencesPatch = Schema.Struct({
  timeZone: Schema.optionalKey(TimeZoneName),
  dayCutoffHour: Schema.optionalKey(DayCutoffHour),
  appearance: Schema.optionalKey(Appearance),
  hideFromAgents: Schema.optionalKey(Schema.Boolean)
})

export type PreferencesPatch = typeof PreferencesPatch.Type

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...patch
})
