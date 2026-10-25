import { Appearance, defaultAppearance } from "@sth-life/framework/Appearance.ts"
import { Look, Mode, Palette } from "@sth-life/framework/Appearance.ts"
import { TimeZoneName } from "@sth-life/kernel/Day.ts"
import { Effect, Schema } from "effect"

export { Appearance, Look, Mode, Palette, defaultAppearance }

export const Settings = Schema.Struct({ appearance: Appearance, hideFromAgents: Schema.Boolean })

export type Settings = typeof Settings.Type

export const defaultSettings: Settings = { appearance: defaultAppearance, hideFromAgents: false }

export const StoredSettings = Schema.Struct({
  appearance: Appearance.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.appearance))),
  hideFromAgents: Schema.Boolean.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.hideFromAgents)))
})

export const Preferences = Schema.Struct({ timeZone: TimeZoneName, ...Settings.fields })

export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = { timeZone: TimeZoneName.make("America/Toronto"), ...defaultSettings }

export const PreferencesPatch = Schema.Struct({
  timeZone: Schema.optionalKey(TimeZoneName),
  appearance: Schema.optionalKey(Appearance),
  hideFromAgents: Schema.optionalKey(Schema.Boolean)
})

export type PreferencesPatch = typeof PreferencesPatch.Type

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...patch
})
