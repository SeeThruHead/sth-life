import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { Clock, Config, DateTime, Duration, Effect, Fiber, FileSystem, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { Day, DayCutoffHour } from "@sth-life/kernel/Day.ts"
import { atNow, now } from "../test/support.ts"
import * as Jobs from "./Jobs.ts"
import { TimeTravel, afterTravel, durationUntil, realNow } from "./TimeTravel.ts"
import { pickedDay, travelChoices } from "./TimeTravelContract.ts"

const shownNow = Effect.map(DateTime.now, DateTime.formatIso)

const travelFile = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const folder = yield* fs.makeTempDirectoryScoped()

  return `${folder}/time-travel.json`
})

const travellingBy = Effect.fnUntraced(function* (days: number) {
  const travel = yield* TimeTravel
  yield* travel.travel(Duration.days(days))

  return yield* shownNow
})

const toronto = Effect.map(DateTime.zoneMakeNamedEffect("America/Toronto"), (timeZone) => ({
  timeZone,
  cutoffHour: DayCutoffHour.make(2)
}))

describe("time travel", () => {
  it("offers a day, a week, the month's end and the next month, and takes only a later picked day", () => {
    assert.deepStrictEqual(
      travelChoices(Day.make("2026-11-15")).map((choice) => choice.to),
      ["2026-11-16", "2026-11-22", "2026-11-30", "2026-12-01"]
    )
    assert.deepStrictEqual(
      travelChoices(Day.make("2026-11-30")).map((choice) => choice.label),
      ["A day", "A week", "Next month"]
    )
    assert.deepStrictEqual(
      ["2026-12-03", "2026-11-15", "2026-11-01", ""].map((text) => pickedDay(text, Day.make("2026-11-15"))),
      ["2026-12-03", null, null, null]
    )
  })

  it.effect("moves now forward by what was travelled, and keeps it for the next start", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile

      const travelled = yield* travellingBy(12).pipe(Effect.provide(TimeTravel.travelling(file)))
      const restarted = yield* shownNow.pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.strictEqual(travelled, "2026-10-30T16:00:00.000Z")
      assert.strictEqual(restarted, "2026-10-30T16:00:00.000Z")
      const shown = yield* shownNow
      assert.strictEqual(shown, "2026-10-18T16:00:00.000Z")
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("refuses to go back, and starts from the real time when the saved file can't be read", () =>
    Effect.gen(function* () {
      yield* atNow
      const fs = yield* FileSystem.FileSystem
      const file = yield* travelFile
      yield* fs.writeFileString(file, "not json")

      const refused = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        const error = yield* Effect.flip(travel.travel(Duration.negate(Duration.days(1))))

        return { message: error.message, now: yield* shownNow }
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.deepStrictEqual(refused, { message: "Time travel only goes forward", now: "2026-10-18T16:00:00.000Z" })
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("its clock adds the offset to wall time and leaves monotonic time and sleeping alone", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile

      const read = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        yield* travel.travel(Duration.seconds(1))
        const base = yield* Effect.clockWith(Effect.succeed)
        const sleeper = yield* Effect.forkChild(travel.clock.sleep(Duration.minutes(1)))
        yield* TestClock.adjust(Duration.minutes(1))
        yield* Fiber.join(sleeper)

        return {
          millis: travel.clock.currentTimeMillisUnsafe() - DateTime.toEpochMillis(now),
          millisEffect: (yield* travel.clock.currentTimeMillis) - DateTime.toEpochMillis(now),
          nanos: travel.clock.currentTimeNanosUnsafe() - (yield* Clock.currentTimeNanos),
          nanosEffect: (yield* travel.clock.currentTimeNanos) - (yield* Clock.currentTimeNanos),
          monotonic: travel.clock.monotonicTimeNanosUnsafe() === base.monotonicTimeNanosUnsafe(),
          monotonicEffect: (yield* travel.clock.monotonicTimeNanos) === (yield* base.monotonicTimeNanos)
        }
      }).pipe(Effect.provide(TimeTravel.layer(file)))

      assert.deepStrictEqual(read, {
        millis: 61_000,
        millisEffect: 61_000,
        nanos: BigInt(1_000_000_000),
        nanosEffect: BigInt(1_000_000_000),
        monotonic: true,
        monotonicEffect: true
      })
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("runs each job registered for after a travel, until its scope closes", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile
      const runs = yield* Ref.make(0)

      const counted = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        yield* Effect.scoped(
          Effect.andThen(afterTravel(Ref.update(runs, (n) => n + 1)), travel.travel(Duration.days(1)))
        )
        yield* travel.travel(Duration.days(1))

        return yield* Ref.get(runs)
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.strictEqual(counted, 1)
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("a job that crashes after a travel is logged, and the travel and the other jobs still finish", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile
      const runs = yield* Ref.make(0)

      const travelled = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        yield* afterTravel(Effect.die("the job broke"))
        yield* afterTravel(Ref.update(runs, (n) => n + 1))
        yield* travel.travel(Duration.days(1))

        return { runs: yield* Ref.get(runs), now: yield* shownNow }
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.deepStrictEqual(travelled, { runs: 1, now: "2026-10-19T16:00:00.000Z" })
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("the real time stays the wall clock's while travelling, and is plain now when not", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile

      const travelling = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        yield* travel.travel(Duration.days(40))

        const real = yield* realNow

        return DateTime.formatIso(real)
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.strictEqual(travelling, "2026-10-18T16:00:00.000Z")
      const real = yield* realNow
      assert.strictEqual(DateTime.formatIso(real), "2026-10-18T16:00:00.000Z")
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )

  it.effect("registers nothing when the suite isn't travelling", () =>
    Effect.gen(function* () {
      const runs = yield* Ref.make(0)
      yield* afterTravel(Ref.update(runs, (n) => n + 1))

      const runCount = yield* Ref.get(runs)
      assert.strictEqual(runCount, 0)
    }).pipe(Effect.scoped)
  )

  it.effect("travelling to a day keeps the time of day in the person's zone, across a clock change", () =>
    Effect.gen(function* () {
      const clock = yield* toronto

      const by = durationUntil(now, clock, Day.make("2026-11-30"))
      const back = durationUntil(now, clock, Day.make("2026-10-17"))

      assert.strictEqual(Duration.toHours(by), 43 * 24 + 1)
      assert.strictEqual(Duration.toHours(back), -24)
    })
  )

  it.effect("a cron job runs when it starts and again right after each travel", () =>
    Effect.gen(function* () {
      yield* atNow
      const file = yield* travelFile
      const runs = yield* Ref.make(0)

      const counted = yield* Effect.gen(function* () {
        const travel = yield* TimeTravel
        yield* Layer.build(
          Jobs.onCron(
            Config.succeed("0 0 1 1 *"),
            Ref.update(runs, (n) => n + 1)
          )
        )
        yield* Effect.yieldNow
        const started = yield* Ref.get(runs)
        yield* travel.travel(Duration.days(1))

        return { started, travelled: yield* Ref.get(runs) }
      }).pipe(Effect.provide(TimeTravel.travelling(file)))

      assert.deepStrictEqual(counted, { started: 1, travelled: 2 })
    }).pipe(Effect.provide(BunServices.layer), Effect.scoped)
  )
})
