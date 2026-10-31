import { Effect, Schema } from "effect"
import type { Clock } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"

export const path = "/time-travel"

export const TravelledNow = Schema.Struct({ now: Schema.DateTimeUtcFromString })
export type TravelledNow = typeof TravelledNow.Type

export const TravelTo = Schema.Struct({ to: Day })
export type TravelTo = typeof TravelTo.Type

const nanosPerMilli = BigInt(1_000_000)

export const travelledClock = (base: Clock.Clock, offsetMillis: () => number): Clock.Clock => ({
  currentTimeMillisUnsafe: () => base.currentTimeMillisUnsafe() + offsetMillis(),
  currentTimeMillis: Effect.sync(() => base.currentTimeMillisUnsafe() + offsetMillis()),
  currentTimeNanosUnsafe: () => base.currentTimeNanosUnsafe() + BigInt(offsetMillis()) * nanosPerMilli,
  currentTimeNanos: Effect.sync(() => base.currentTimeNanosUnsafe() + BigInt(offsetMillis()) * nanosPerMilli),
  monotonicTimeNanosUnsafe: () => base.monotonicTimeNanosUnsafe(),
  monotonicTimeNanos: base.monotonicTimeNanos,
  sleep: (duration) => base.sleep(duration)
})
