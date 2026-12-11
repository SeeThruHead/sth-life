import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Phone, seeded } from "../../../test/phone.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import { countOn } from "@sth-life/habits-domain/tracking/DayCount.ts"
import { addDays } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { ApiClient } from "../api/ApiClient.ts"
import * as Sample from "../sample/sample.ts"
import * as Commands from "./commands.ts"
import { Message } from "./messages.ts"

const data = Sample.data()

const userId = data.profile.profile.userId

const stretch = data.catalogue.habits.find((habit) => habit.name === "Stretch")

const onSampleDay = TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-18T16:00:00Z")))

const unreachable = ApiClient.layer("http://127.0.0.1:9")

const failingSaves = (times: number) =>
  Layer.effect(
    Tracking,
    Effect.gen(function* () {
      const real = yield* Tracking
      const attempts = yield* Ref.make(0)

      return Tracking.of({
        ...real,
        recordDone: (user, done) =>
          Effect.flatMap(
            Ref.getAndUpdate(attempts, (count) => count + 1),
            (attempt) => (attempt < times ? Effect.die("the phone's storage is busy") : real.recordDone(user, done))
          )
      })
    })
  ).pipe(Layer.provideMerge(Layer.mergeAll(Phone, unreachable)))

const onPhone = Layer.mergeAll(Phone, unreachable)

const tap = Effect.fnUntraced(function* (forDay: Day = Sample.today, undo = false) {
  if (stretch === undefined) return yield* Effect.die("sample has Stretch")
  yield* onSampleDay
  yield* seeded(userId, data.catalogue)

  return yield* Commands.Tap({ habitId: stretch.id, forDay, undo }).effect
})

describe("a tap the phone can't keep is never lost quietly", () => {
  it.effect("a tap for a day that hasn't started is refused with the reason, and the screen reloads", () =>
    Effect.gen(function* () {
      const tomorrow = addDays(Sample.today, 1)
      const refused = yield* tap(tomorrow)

      assert.deepStrictEqual(
        refused,
        Message.RefusedChange({
          reason: `${tomorrow} hasn't started yet; today is ${Sample.today}`
        })
      )
    }).pipe(Effect.provide(onPhone))
  )

  it.effect("taking back a tap when nothing was logged says so", () =>
    Effect.gen(function* () {
      const refused = yield* tap(Sample.today, true)

      assert.deepStrictEqual(refused, Message.RefusedChange({ reason: "There is nothing logged for that day to undo" }))
    }).pipe(Effect.provide(onPhone))
  )

  it.effect("a save the phone's storage fails once is tried again and the tap counts", () =>
    Effect.gen(function* () {
      const saved = yield* tap()

      assert.strictEqual(saved._tag, "StoreChanged")

      if (saved._tag !== "StoreChanged" || stretch === undefined) return
      assert.strictEqual(countOn(saved.counts.counts, stretch.id, Sample.today), 1)
    }).pipe(Effect.provide(failingSaves(1)))
  )

  it.effect("a save that keeps failing tells the person the tap wasn't saved, and the screen reloads", () =>
    Effect.gen(function* () {
      const failed = yield* tap()

      assert.deepStrictEqual(failed, Message.Failed({ error: "That tap couldn't be saved on this phone. Try again." }))
    }).pipe(Effect.provide(failingSaves(10)))
  )
})

describe("putting a habit off", () => {
  it.effect("taking back a deferral that was never made says so instead of doing nothing", () =>
    Effect.gen(function* () {
      if (stretch === undefined) return assert.fail("sample has Stretch")
      yield* onSampleDay
      yield* seeded(userId, data.catalogue)

      const refused = yield* Commands.Defer({ habitId: stretch.id, undo: true }).effect

      assert.deepStrictEqual(refused, Message.RefusedChange({ reason: "That habit wasn't put off that day" }))
    }).pipe(Effect.provide(onPhone))
  )
})
