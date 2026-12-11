import { Effect, Schema } from "effect"
import type { Clock } from "effect"
import { Day, addDays, startOfNextMonth } from "@sth-life/kernel/Day.ts"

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

export type TravelChoice = { readonly label: string; readonly to: Day }

export const travelChoices = (today: Day): ReadonlyArray<TravelChoice> => {
  const nextMonth = startOfNextMonth(today)
  const monthEnd = addDays(nextMonth, -1)

  return [
    { label: "A day", to: addDays(today, 1) },
    { label: "A week", to: addDays(today, 7) },
    ...(monthEnd === today ? [] : [{ label: "End of the month", to: monthEnd }]),
    { label: "Next month", to: nextMonth }
  ]
}

export const pickedDay = (text: string, today: Day): Day | null => {
  if (!Schema.is(Day)(text)) return null

  if (text <= today) return null

  return text
}
