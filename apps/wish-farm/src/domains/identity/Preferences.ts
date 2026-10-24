import { TimeZoneName } from "@sth-life/kernel/Day.ts"
import { Effect, Schema } from "effect"

export const Look = Schema.Literals(["soft", "crisp", "calm"])

export type Look = typeof Look.Type

export const Palette = Schema.Literals(["linen", "ember", "tide", "moss", "dusk", "graphite", "bloom", "ynab"])

export type Palette = typeof Palette.Type

export const Mode = Schema.Literals(["light", "dark"])

export type Mode = typeof Mode.Type

export const Appearance = Schema.Struct({ look: Look, palette: Palette, mode: Mode })

export type Appearance = typeof Appearance.Type

export const defaultAppearance: Appearance = { look: "soft", palette: "linen", mode: "light" }

export const Settings = Schema.Struct({ appearance: Appearance })

export type Settings = typeof Settings.Type

export const defaultSettings: Settings = { appearance: defaultAppearance }

export const StoredSettings = Schema.Struct({
  appearance: Appearance.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.appearance)))
})

export const Preferences = Schema.Struct({ timeZone: TimeZoneName, ...Settings.fields })

export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = { timeZone: TimeZoneName.make("America/Toronto"), ...defaultSettings }

export const PreferencesPatch = Schema.Struct({
  timeZone: Schema.optionalKey(TimeZoneName),
  appearance: Schema.optionalKey(Appearance)
})

export type PreferencesPatch = typeof PreferencesPatch.Type

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...patch
})
