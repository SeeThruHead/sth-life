import { Cron, Effect, Layer, Schedule } from "effect"
import type { Config } from "effect"
import { afterTravel } from "./TimeTravel.ts"

export const onCron = <R>(expression: Config.Config<string>, job: Effect.Effect<void, never, R>) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const schedule = yield* expression
      const cron = yield* Effect.fromResult(Cron.parse(schedule))

      yield* job.pipe(Effect.repeat(Schedule.cron(cron)), Effect.forkScoped)
      yield* afterTravel(job)
    }).pipe(Effect.orDie)
  )
