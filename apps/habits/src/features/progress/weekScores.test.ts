import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { TestClock } from "effect/testing"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { HabitWeekScored } from "@sth-life/habits-contract/Events.ts"
import { Day, addDays } from "@sth-life/kernel/Day.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { TestServices, asActor, atNow, givenCategory, givenHabit, signedIn } from "../../../test/support.ts"
import { updateHabit } from "../habits/handlers.ts"
import { logHabit } from "../log/handlers.ts"
import { scheduledWeekScores, scoreWeekFor } from "./weekScores.ts"

const week = Day.make("2026-10-04")

const Payload = Schema.fromJsonString(HabitWeekScored.payload)

const published = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  const rows = yield* sql<{ readonly topic: string; readonly payload: string }>`
    SELECT topic, payload FROM framework_bus_outbox ORDER BY rowid`

  return yield* Effect.forEach(rows, (row) =>
    Effect.map(Schema.decodeEffect(Payload)(row.payload), (payload) => ({ topic: row.topic, ...payload }))
  )
})

const tracked = Effect.fnUntraced(function* (userId: Parameters<typeof givenHabit>[0], days: number) {
  const run = asActor({ userId })
  const health = yield* givenCategory(userId, "Health")
  const habit = yield* givenHabit(userId, health, days === 7 ? "Vitamins" : "Water")
  yield* updateHabit.run({ habitId: habit.id, trackedSince: Day.make("2026-09-01") }).pipe(run)
  yield* Effect.forEach(
    Array.from({ length: days }, (_, offset) => addDays(week, offset)),
    (forDay) => logHabit.run({ habitId: habit.id, forDay }).pipe(run),
    { discard: true }
  )

  return habit
})

describe("publishing a habit's week", () => {
  it.effect(
    "once a week has closed, each tracked habit's score is published once, under the person's sign-in identity",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const shane = yield* signedIn
        const vitamins = yield* tracked(shane.userId, 7)
        const water = yield* tracked(shane.userId, 4)
        yield* scoreWeekFor(shane.userId)
        yield* scoreWeekFor(shane.userId)
        const events = yield* published

        assert.deepStrictEqual(
          events.map((event) => [
            event.topic,
            event.person,
            event.habitId,
            event.habitName,
            event.week,
            event.score === 1
          ]),
          [
            ["v1.HabitWeekScored", "pocket-id|shane", vitamins.id, "Vitamins", week, true],
            ["v1.HabitWeekScored", "pocket-id|shane", water.id, "Water", week, false]
          ]
        )
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("runs when the app starts and then every hour, for everyone; a person this app can't name is skipped", () =>
    Effect.gen(function* () {
      yield* atNow
      const shane = yield* signedIn
      yield* tracked(shane.userId, 7)
      const identity = yield* Identity

      const other = yield* identity.provisionUser({
        subject: Subject.make("pocket-id|other"),
        displayName: DisplayName.make("Other")
      })

      yield* tracked(other, 7)
      yield* scoreWeekFor(UserId.make("01900000-0000-7000-8000-000000000099"))
      yield* Layer.build(scheduledWeekScores)
      yield* TestClock.adjust("1 hour")

      assert.deepStrictEqual((yield* published).map((event) => event.person).toSorted(), [
        "pocket-id|other",
        "pocket-id|shane"
      ])
    }).pipe(Effect.scoped, Effect.provide(TestServices))
  )
})
