import { DateTime, Effect, Layer, Option } from "effect"
import { dayOf } from "@sth-life/kernel/Day.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import { newUserPreferences } from "@sth-life/habits-domain/settings/Preferences.ts"
import { LocalLog } from "./LocalLog.ts"

export const layer: Layer.Layer<Today, never, LocalLog> = Layer.effect(
  Today,
  Effect.gen(function* () {
    const local = yield* LocalLog

    return Today.of({
      of: Effect.fnUntraced(function* () {
        const saved = yield* local.profile

        const preferences = Option.match(saved, {
          onNone: () => newUserPreferences,
          onSome: (view) => view.profile.preferences
        })

        const timeZone = yield* DateTime.zoneMakeNamedEffect(preferences.timeZone).pipe(Effect.orDie)

        const now = yield* DateTime.now

        return dayOf(now, { timeZone, cutoffHour: preferences.dayCutoffHour })
      })
    })
  })
)
