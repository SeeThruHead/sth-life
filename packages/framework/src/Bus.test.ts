import { describe, expect, it } from "@effect/vitest"
import { Effect, Exit, Layer, Ref, Schedule, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { EventId } from "@sth-life/kernel/Ids.ts"
import { memoryBus } from "../test/memoryBus.ts"
import { Infrastructure } from "../test/support.ts"
import { Bus } from "./Bus.ts"
import { BusRepo } from "./BusRepo.ts"
import { defineTopic } from "./Outbox.ts"
import { Publisher } from "./Publisher.ts"
import { relay } from "./Relay.ts"
import { on, subscribe } from "./Subscriptions.ts"

const Thing = defineTopic("test.thing", Schema.Struct({ n: Schema.Finite }))
const Other = defineTopic("test.other", Schema.Struct({ n: Schema.Finite }))

const appWith = (bus: Layer.Layer<Bus>) =>
  Publisher.layer.pipe(Layer.provideMerge(BusRepo.layer), Layer.provideMerge(Infrastructure), Layer.provideMerge(bus))

const eventually = <E, R>(check: Effect.Effect<boolean, E, R>) =>
  check.pipe(
    Effect.repeat({ schedule: Schedule.spaced("5 millis"), until: (done) => done }),
    Effect.timeout("5 seconds")
  )

const published = Effect.gen(function* () {
  const publisher = yield* Publisher
  const sql = yield* SqlClient.SqlClient

  return (n: number) => sql.withTransaction(publisher.publish(Thing, { n }))
})

const onBus = (publisher: string) => Effect.flatMap(Bus, (bus) => bus.after(publisher, 0, 1000))

describe("publishing", () => {
  it.effect("an event is kept only when its transaction commits", () =>
    Effect.gen(function* () {
      const publisher = yield* Publisher
      const repo = yield* BusRepo
      const sql = yield* SqlClient.SqlClient

      yield* Effect.exit(sql.withTransaction(Effect.andThen(publisher.publish(Thing, { n: 1 }), Effect.fail("undo"))))
      const waiting = yield* repo.waiting(10)
      expect(waiting).toEqual([])

      yield* sql.withTransaction(publisher.publish(Thing, { n: 2 }))
      const [only] = yield* repo.waiting(10)
      expect(only?.topic).toBe("test.thing")
      expect(only?.payload).toBe('{"n":2}')
    }).pipe(Effect.provide(appWith(memoryBus())))
  )
})

describe("the relay", () => {
  it.live("sends waiting events to the bus in order and clears them; a resent event is stored once", () =>
    Effect.gen(function* () {
      const publish = yield* published
      const repo = yield* BusRepo
      const bus = yield* Bus
      yield* publish(1)
      yield* publish(2)
      const [first] = yield* repo.waiting(10)

      if (first === undefined) return expect.fail("nothing waiting")
      const { seq: _seq, ...already } = first
      yield* bus.append("shop", [already])

      yield* Effect.forkScoped(relay("shop", "5 millis"))
      yield* eventually(Effect.map(repo.waiting(10), (rows) => rows.length === 0))

      const events = yield* onBus("shop")
      expect(events.map((event) => [event.seq, event.payload])).toEqual([
        [1, '{"n":1}'],
        [2, '{"n":2}']
      ])
    }).pipe(Effect.scoped, Effect.provide(appWith(memoryBus())))
  )

  it.live(
    "waits while there is nothing to send, and keeps an event in the outbox and tries again when the bus fails",
    () =>
      Effect.gen(function* () {
        const publish = yield* published
        yield* Effect.forkScoped(relay("shop", "5 millis"))
        yield* Effect.sleep("20 millis")
        yield* publish(1)

        yield* eventually(Effect.map(onBus("shop"), (events) => events.length === 1))
      }).pipe(Effect.scoped, Effect.provide(appWith(memoryBus(2))))
  )
})

const appendThings = (publisher: string, values: ReadonlyArray<readonly [string, number]>) =>
  Effect.flatMap(Bus, (bus) =>
    bus.append(
      publisher,
      values.map(([topic, n], index) => ({
        id: EventId.make(`01900000-0000-7000-8000-${String(index + 1).padStart(12, "0")}`),
        topic,
        payload: JSON.stringify({ n }),
        at: "2026-10-24T12:00:00Z"
      }))
    )
  )

const recording = (seen: Ref.Ref<ReadonlyArray<number>>, failOnce: Ref.Ref<boolean>) =>
  on(
    Thing,
    Effect.fnUntraced(function* ({ n }) {
      const failing = n === 3 && (yield* Ref.getAndSet(failOnce, false))

      if (failing) return yield* Effect.die("handler crashed")

      yield* Ref.update(seen, (all) => [...all, n])
    })
  )

describe("a subscription", () => {
  it.live(
    "handles each event after its position once, skips topics it doesn't handle, retries a crash, and survives a restart",
    () =>
      Effect.gen(function* () {
        const seen = yield* Ref.make<ReadonlyArray<number>>([])
        const failOnce = yield* Ref.make(true)
        const repo = yield* BusRepo
        const handlers = [recording(seen, failOnce), on(Other, () => Effect.void)]
        yield* appendThings("shop", [
          ["test.thing", 1],
          ["test.unknown", 2],
          ["test.thing", 3]
        ])

        yield* Layer.build(subscribe("shop", handlers, "20 millis")).pipe(Effect.scoped, Effect.andThen(Effect.void))
        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Layer.build(subscribe("shop", handlers, "20 millis"))
            yield* eventually(Effect.map(Ref.get(seen), (all) => all.length === 2))
          })
        )
        const handled = yield* Ref.get(seen)
        expect(handled).toEqual([1, 3])
        const position = yield* repo.position("shop")
        expect(position).toBe(3)

        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Layer.build(subscribe("shop", handlers, "1 minute"))
            yield* Effect.sleep("30 millis")
            yield* Effect.flatMap(Bus, (bus) =>
              bus.append("shop", [
                {
                  id: EventId.make("01900000-0000-7000-8000-0000000000ff"),
                  topic: "test.thing",
                  payload: '{"n":4}',
                  at: "x"
                }
              ])
            )
            yield* eventually(Effect.map(Ref.get(seen), (all) => all.length === 3))
          })
        )
        const handledAfter = yield* Ref.get(seen)
        expect(handledAfter).toEqual([1, 3, 4])
      }).pipe(Effect.provide(appWith(memoryBus())))
  )

  it.live("works through a long backlog in batches", () =>
    Effect.gen(function* () {
      const seen = yield* Ref.make<ReadonlyArray<number>>([])
      const never = yield* Ref.make(false)
      yield* appendThings(
        "shop",
        Array.from({ length: 150 }, (_, index) => ["test.thing", index + 10] as const)
      )

      yield* Layer.build(subscribe("shop", [recording(seen, never)]))
      yield* eventually(Effect.map(Ref.get(seen), (all) => all.length === 150))
    }).pipe(Effect.scoped, Effect.provide(appWith(memoryBus())))
  )

  it.effect("an event that fails to decode stops the subscription from moving past it", () =>
    Effect.gen(function* () {
      const handle = on(Thing, () => Effect.void).handle
      const exit = yield* Effect.exit(handle("not json"))

      expect(Exit.isFailure(exit)).toBe(true)
    })
  )
})
