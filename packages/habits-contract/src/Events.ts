import { Schema } from "effect"
import { Person } from "@sth-life/framework/Internal.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { Day } from "@sth-life/kernel/Day.ts"

export const publisher = "habits"

export const WeekScore = Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 }))

export const HabitWeekScored = defineTopic(
  "v1.HabitWeekScored",
  Schema.Struct({
    person: Person,
    habitId: Schema.String,
    habitName: Schema.String,
    week: Day,
    score: WeekScore
  })
)

export const isPerfect = (score: number): boolean => score === 1
