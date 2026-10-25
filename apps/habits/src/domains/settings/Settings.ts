import { Context, Effect, Layer, Schema } from "effect"
import * as AppSettings from "@sth-life/framework/identity/AppSettings.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { NewUserPreferences } from "@sth-life/framework/identity/Preferences.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { StoredSettings, newUserPreferences } from "./Preferences.ts"
import type { Settings as HabitSettings } from "./Preferences.ts"
import type { Schedule } from "./ReminderTimes.ts"

export class Settings extends Context.Service<Settings, AppSettings.AppSettings<HabitSettings>>()(
  "habits/domains/settings/Settings"
) {
  static readonly remindersChanged = defineTopic("identity.reminders-changed", Schema.Struct({ userId: UserId }))

  static readonly layer = AppSettings.layer(Settings, StoredSettings)

  static readonly newUser = Layer.succeed(NewUserPreferences, newUserPreferences)

  static readonly schedules: Effect.Effect<
    ReadonlyArray<{ readonly userId: UserId; readonly schedule: Schedule }>,
    never,
    Settings | Identity
  > = Effect.gen(function* () {
    const settings = yield* Settings
    const identity = yield* Identity
    const everyone = yield* settings.everyone

    return yield* Effect.forEach(everyone, (person) =>
      Effect.map(identity.dayClock(person.userId), (clock) => ({
        userId: person.userId,
        schedule: { clock, reminders: person.settings.reminders }
      }))
    )
  }).pipe(Effect.withSpan("Settings.schedules"))
}
