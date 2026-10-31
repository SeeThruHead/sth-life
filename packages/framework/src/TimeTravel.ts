import { Clock, Context, DateTime, Duration, Effect, FileSystem, Layer, Option, Ref, Schema, Semaphore } from "effect"
import type { Scope } from "effect"
import { daysBetween, dayOf } from "@sth-life/kernel/Day.ts"
import type { Day, DayClock } from "@sth-life/kernel/Day.ts"

export class TravelledBackwards extends Schema.TaggedError<TravelledBackwards, { readonly brand: unique symbol }>()(
  "TravelledBackwards",
  {}
) {
  override get message() {
    return "Time travel only goes forward"
  }
}

export const Travelled = Schema.Struct({ offsetMillis: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)) })
export type Travelled = typeof Travelled.Type

const TravelledJson = Schema.fromJsonString(Travelled)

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

export const durationUntil = (now: DateTime.Utc, clock: DayClock, to: Day): Duration.Duration => {
  const days = daysBetween(dayOf(now, clock), to)
  const target = DateTime.add(DateTime.setZone(now, clock.timeZone), { days })

  return Duration.millis(DateTime.toEpochMillis(target) - DateTime.toEpochMillis(now))
}

const ranAfterTravel = (job: Effect.Effect<void>) =>
  Effect.catchCause(job, (cause) => Effect.logWarning("a job run after time travel failed", cause))

export class TimeTravel extends Context.Service<
  TimeTravel,
  {
    readonly clock: Clock.Clock
    readonly realNow: Effect.Effect<DateTime.Utc>
    readonly travel: (by: Duration.Duration) => Effect.Effect<void, TravelledBackwards>
    readonly afterEach: (job: Effect.Effect<void>) => Effect.Effect<void, never, Scope.Scope>
  }
>()("sth-life/framework/TimeTravel") {
  static readonly layer = (file: string): Layer.Layer<TimeTravel, never, FileSystem.FileSystem> =>
    Layer.effect(
      TimeTravel,
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const base = yield* Effect.clockWith(Effect.succeed)
        const saved = yield* fs.readFileString(file).pipe(
          Effect.flatMap(Schema.decodeEffect(TravelledJson)),
          Effect.orElseSucceed(() => ({ offsetMillis: 0 }))
        )
        const offset = yield* Ref.make(saved.offsetMillis)
        const jobs = yield* Ref.make<ReadonlyArray<Effect.Effect<void>>>([])
        const travelling = yield* Semaphore.make(1)

        const save = (offsetMillis: number) =>
          Schema.encodeEffect(TravelledJson)({ offsetMillis }).pipe(
            Effect.flatMap((text) => fs.writeFileString(file, text)),
            Effect.orDie
          )

        const moved = Effect.fnUntraced(function* (by: Duration.Duration) {
          const millis = Math.round(Duration.toMillis(by))
          if (millis < 0) return yield* new TravelledBackwards()
          const next = yield* Ref.updateAndGet(offset, (current) => current + millis)

          yield* save(next)
        }, travelling.withPermits(1))

        const travel = (by: Duration.Duration) =>
          Effect.andThen(
            moved(by),
            Effect.flatMap(Ref.get(jobs), (all) =>
              Effect.forEach(all, ranAfterTravel, { concurrency: "unbounded", discard: true })
            )
          )

        const afterEach = (job: Effect.Effect<void>) =>
          Effect.asVoid(
            Effect.acquireRelease(
              Ref.update(jobs, (all) => [...all, job]),
              () => Ref.update(jobs, (all) => all.filter((each) => each !== job))
            )
          )

        return TimeTravel.of({
          clock: travelledClock(base, () => Ref.getUnsafe(offset)),
          realNow: Effect.map(base.currentTimeMillis, DateTime.makeUnsafe),
          travel,
          afterEach
        })
      })
    )

  static readonly travelling = (file: string) =>
    Layer.effect(
      Clock.Clock,
      Effect.map(TimeTravel, (travel) => travel.clock)
    ).pipe(Layer.provideMerge(TimeTravel.layer(file)))
}

export const afterTravel = Effect.fnUntraced(function* <R>(job: Effect.Effect<void, never, R>) {
  const travel = yield* Effect.serviceOption(TimeTravel)
  const context = yield* Effect.context<R>()

  yield* Option.match(travel, {
    onNone: () => Effect.void,
    onSome: (found) => found.afterEach(Effect.provideContext(job, context))
  })
})

export const realNow = Effect.flatMap(Effect.serviceOption(TimeTravel), (travel) =>
  Option.match(travel, { onNone: () => DateTime.now, onSome: (found) => found.realNow })
)
