import { Effect, Layer, Schema, Stream } from "effect"
import type { Duration } from "effect"
import { SqlClient } from "effect/sql"
import { Bus } from "./Bus.ts"
import type { Published } from "./Bus.ts"
import { BusRepo } from "./BusRepo.ts"
import type { Topic } from "./Outbox.ts"

export type Handler<R> = { readonly topic: string; readonly handle: (json: string) => Effect.Effect<void, never, R> }

export const on = <Name extends string, A, I, R>(
  topic: Topic<Name, A, I>,
  handle: (payload: A) => Effect.Effect<void, never, R>
): Handler<R> => ({
  topic: topic.name,
  handle: (json) =>
    Schema.decodeEffect(Schema.fromJsonString(topic.payload))(json).pipe(Effect.orDie, Effect.flatMap(handle))
})

const batch = 100

export const subscribe = <R>(
  publisher: string,
  handlers: ReadonlyArray<Handler<R>>,
  recheck: Duration.Input = "5 seconds"
) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const bus = yield* Bus
      const repo = yield* BusRepo
      const sql = yield* SqlClient.SqlClient
      const byTopic = new Map(handlers.map((handler) => [handler.topic, handler] as const))

      const handleOne = (event: Published) =>
        sql
          .withTransaction(
            Effect.andThen(
              byTopic.get(event.topic)?.handle(event.payload) ?? Effect.void,
              repo.handled(publisher, event.seq)
            )
          )
          .pipe(Effect.orDie)

      const catchUp: Effect.Effect<void, never, R> = Effect.gen(function* () {
        const position = yield* repo.position(publisher)
        const events = yield* bus.after(publisher, position, batch)
        yield* Effect.forEach(events, handleOne, { discard: true })

        if (events.length === batch) yield* catchUp
      })

      const next = bus.appended(publisher).pipe(Stream.take(1), Stream.runDrain, Effect.timeoutOption(recheck))

      yield* catchUp.pipe(
        Effect.catchDefect((defect) => Effect.logError(`handling ${publisher}'s events failed; retrying`, defect)),
        Effect.andThen(next),
        Effect.forever,
        Effect.annotateLogs({ subscribedTo: publisher }),
        Effect.forkScoped
      )
    })
  )
