import { DateTime, Effect, Layer } from "effect"
import { DayCutoffHour, dayOf } from "@sth-life/kernel/Day.ts"
import { Today } from "@sth-life/kernel/Today.ts"

const zoneName = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone

export const layer: Layer.Layer<Today> = Layer.succeed(Today)(
  Today.of({
    of: Effect.fnUntraced(function* () {
      const timeZone = yield* DateTime.zoneMakeNamedEffect(zoneName()).pipe(Effect.orDie)

      const now = yield* DateTime.now

      return dayOf(now, { timeZone, cutoffHour: DayCutoffHour.make(2) })
    })
  })
)
