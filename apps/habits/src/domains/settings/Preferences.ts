import { Appearance, defaultAppearance } from "@sth-life/framework/Appearance.ts"
import { Look, Mode, Palette } from "@sth-life/framework/Appearance.ts"
import * as Core from "@sth-life/framework/identity/Preferences.ts"
import { Profile as CoreProfile } from "@sth-life/framework/identity/Account.ts"
import { DayCutoffHour } from "@sth-life/kernel/Day.ts"
import { Effect, Schema } from "effect"

export { Appearance, Look, Mode, Palette, defaultAppearance }

export const ReminderSlot = Schema.Literals(["morning", "afternoon", "evening"])

export type ReminderSlot = typeof ReminderSlot.Type

export const MinuteOfDay = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 1439 })).pipe(
  Schema.brand("MinuteOfDay")
)

export type MinuteOfDay = typeof MinuteOfDay.Type

export const Percent = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 100 })).pipe(Schema.brand("Percent"))

export type Percent = typeof Percent.Type

export const Reminder = Schema.Struct({ slot: ReminderSlot, on: Schema.Boolean, minute: MinuteOfDay })

export type Reminder = typeof Reminder.Type

export const defaultReminders: ReadonlyArray<Reminder> = [
  { slot: "morning", on: true, minute: MinuteOfDay.make(480) },
  { slot: "afternoon", on: false, minute: MinuteOfDay.make(780) },
  { slot: "evening", on: true, minute: MinuteOfDay.make(1230) }
]

export const Settings = Schema.Struct({
  away: Schema.Boolean,
  awayShare: Percent,
  reminders: Schema.Array(Reminder)
})

export type Settings = typeof Settings.Type

export const defaultSettings: Settings = {
  away: false,
  awayShare: Percent.make(20),
  reminders: defaultReminders
}

export const StoredSettings = Schema.Struct({
  away: Schema.Boolean.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.away))),
  awayShare: Percent.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.awayShare))),
  reminders: Schema.Array(Reminder).pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(defaultSettings.reminders)))
})

export const newUserPreferences: Core.Preferences = { ...Core.defaultPreferences, dayCutoffHour: DayCutoffHour.make(2) }

export const Preferences = Schema.Struct({ ...Core.Preferences.fields, ...Settings.fields })

export type Preferences = typeof Preferences.Type

export const defaultPreferences: Preferences = { ...newUserPreferences, ...defaultSettings }

export const PreferencesPatch = Schema.Struct({
  ...Core.PreferencesPatch.fields,
  away: Schema.optionalKey(Schema.Boolean),
  awayShare: Schema.optionalKey(Percent),
  reminders: Schema.optionalKey(Schema.Array(Reminder))
})

export type PreferencesPatch = typeof PreferencesPatch.Type

export const Profile = Schema.Struct({ ...CoreProfile.fields, preferences: Preferences })

export type Profile = typeof Profile.Type

export const changesReminders = (patch: PreferencesPatch): boolean =>
  ["reminders", "timeZone", "dayCutoffHour"].some((key) => key in patch)

export const applyPatch = (preferences: Preferences, patch: PreferencesPatch): Preferences => ({
  ...preferences,
  ...patch
})

export const split = (
  patch: PreferencesPatch
): { readonly core: Core.PreferencesPatch; readonly settings: Partial<Settings> } => {
  const { away, awayShare, reminders, ...core } = patch

  return {
    core,
    settings: {
      ...(away === undefined ? {} : { away }),
      ...(awayShare === undefined ? {} : { awayShare }),
      ...(reminders === undefined ? {} : { reminders })
    }
  }
}

export const combine = (core: Core.Preferences, settings: Settings): Preferences => ({ ...core, ...settings })
