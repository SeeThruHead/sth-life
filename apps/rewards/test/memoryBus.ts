import { Effect, Layer, PubSub, Ref, Stream } from "effect"
import { Bus } from "@sth-life/framework/Bus.ts"
import type { Outgoing, Published } from "@sth-life/framework/Bus.ts"

const appendOnce = (log: ReadonlyArray<Published>, publisher: string, event: Outgoing): ReadonlyArray<Published> =>
  log.some((existing) => existing.id === event.id)
    ? log
    : [...log, { publisher, seq: log.filter((existing) => existing.publisher === publisher).length + 1, ...event }]

export const memoryBus = (failedAppends = 0) =>
  Layer.effect(
    Bus,
    Effect.gen(function* () {
      const log = yield* Ref.make<ReadonlyArray<Published>>([])
      const failures = yield* Ref.make(failedAppends)
      const news = yield* PubSub.unbounded<{ readonly publisher: string; readonly seq: number }>()

      const append = Effect.fnUntraced(function* (publisher: string, events: ReadonlyArray<Outgoing>) {
        const left = yield* Ref.getAndUpdate(failures, (count) => Math.max(0, count - 1))

        if (left > 0) return yield* Effect.die("the bus is unavailable")

        const next = yield* Ref.updateAndGet(log, (current) =>
          events.reduce((acc, event) => appendOnce(acc, publisher, event), current)
        )

        yield* PubSub.publish(news, { publisher, seq: next.filter((event) => event.publisher === publisher).length })
      })

      const after = (publisher: string, seq: number, limit: number) =>
        Effect.map(Ref.get(log), (current) =>
          current.filter((event) => event.publisher === publisher && event.seq > seq).slice(0, limit)
        )

      const appended = (publisher: string) =>
        Stream.fromPubSub(news).pipe(
          Stream.filter((item) => item.publisher === publisher),
          Stream.map((item) => item.seq)
        )

      return Bus.of({ append, after, appended })
    })
  )
