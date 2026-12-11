import { describe, expect, it } from "@effect/vitest"
import { BunCrypto, BunServices } from "@effect/platform-bun"
import { Effect, Fiber, FileSystem, Layer, Option, Ref, Schedule, Schema, Scope, Stream } from "effect"
import { SecureRandom } from "effect/crypto"
import { SqlClient } from "effect/sql"
import { EventId } from "@sth-life/kernel/Ids.ts"
import { Bus } from "@sth-life/framework/Bus.ts"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { migrations as framework } from "@sth-life/framework/migrations.ts"
import { defineTopic } from "@sth-life/framework/Outbox.ts"
import { Publisher } from "@sth-life/framework/Publisher.ts"
import { on, subscribe } from "@sth-life/framework/Subscriptions.ts"
import * as App from "./App.ts"
import { freePort } from "./App.testing.ts"
import * as BusLog from "./BusLog.ts"
import * as Runner from "./Runner.ts"

const event = (n: number, topic = "test.thing") => ({
  id: EventId.make(`01900000-0000-7000-8000-${String(n).padStart(12, "0")}`),
  topic,
  payload: JSON.stringify({ n }),
  at: "2026-10-24T12:00:00Z"
})

const eventually = <E, R>(check: Effect.Effect<boolean, E, R>) =>
  check.pipe(
    Effect.repeat({ schedule: Schedule.spaced("10 millis"), until: (done) => done }),
    Effect.timeout("10 seconds")
  )

const inTemp = Effect.fnUntraced(
  function* <A, E>(
    body: (folder: string) => Effect.Effect<A, E, FileSystem.FileSystem | Scope.Scope | SecureRandom.SecureRandom>
  ) {
    const fs = yield* FileSystem.FileSystem
    const folder = yield* fs.makeTempDirectoryScoped()

    return yield* body(folder)
  },
  Effect.scoped,
  Effect.provide([BunServices.layer, BunCrypto.layer])
)

describe("the bus log", () => {
  it.live(
    "numbers each publisher's events in order, stores a resent event once, tells listeners, and keeps them on disk",
    () =>
      inTemp(
        Effect.fnUntraced(function* (folder) {
          const file = `${folder}/bus.db`

          const heard = yield* Effect.gen(function* () {
            const bus = yield* Bus
            const listening = yield* bus.appended("shop").pipe(Stream.take(2), Stream.runCollect, Effect.forkScoped)
            yield* Effect.sleep("20 millis")

            yield* bus.append("shop", [event(1), event(2)])
            yield* bus.append("shop", [event(2), event(3)])
            yield* bus.append("other", [event(4)])

            expect((yield* bus.after("shop", 0, 10)).map((each) => [each.seq, each.payload])).toEqual([
              [1, '{"n":1}'],
              [2, '{"n":2}'],
              [3, '{"n":3}']
            ])
            expect((yield* bus.after("shop", 1, 1)).map((each) => each.seq)).toEqual([2])
            expect((yield* bus.after("other", 0, 10)).map((each) => each.seq)).toEqual([1])

            return yield* Effect.exit(Fiber.join(listening))
          }).pipe(Effect.scoped, Effect.provide(BusLog.layer(file)))

          expect(heard._tag).toBe("Success")

          const reopened = yield* Effect.flatMap(Bus, (bus) => bus.after("shop", 0, 10)).pipe(
            Effect.provide(BusLog.layer(file))
          )

          expect(reopened.length).toBe(3)
        })
      )
  )
})

const Sold = defineTopic("shop.sold", Schema.Struct({ item: Schema.String }))

const shop = App.make({
  name: "shop",
  version: "1.0.0",
  migrations: {},
  layer: Layer.effectDiscard(
    Effect.gen(function* () {
      const publisher = yield* Publisher
      const sql = yield* SqlClient.SqlClient
      yield* sql.withTransaction(publisher.publish(Sold, { item: "tent" }))
    }).pipe(Effect.orDie)
  )
})

const ledger = (sold: Ref.Ref<ReadonlyArray<string>>) =>
  App.make({
    name: "ledger",
    version: "1.0.0",
    migrations: {},
    layer: subscribe("shop", [on(Sold, ({ item }) => Ref.update(sold, (all) => [...all, item]))], "50 millis")
  })

describe("apps talking over the bus", () => {
  it.live("an event one app publishes reaches the app that subscribes, once, across a restart", () =>
    inTemp(
      Effect.fnUntraced(function* (root) {
        const sold = yield* Ref.make<ReadonlyArray<string>>([])

        const settings: Runner.Settings = {
          root,
          collector: Option.none(),
          internalKey: Option.none(),
          restartAfter: "10 millis",
          restartAtMost: "50 millis"
        }

        const shopPort = yield* freePort
        const ledgerPort = yield* freePort
        const apps = [Runner.app(shop, shopPort), Runner.app(ledger(sold), ledgerPort)]

        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* Effect.forkScoped(Runner.run(apps, settings))
            yield* eventually(Effect.map(Ref.get(sold), (all) => all.length === 1))
          })
        )
        yield* Effect.scoped(
          Effect.gen(function* () {
            const restartedLedgerPort = yield* freePort
            yield* Effect.forkScoped(Runner.run([Runner.app(ledger(sold), restartedLedgerPort)], settings))
            yield* Effect.sleep("200 millis")
          })
        )

        const soldItems = yield* Ref.get(sold)
        expect(soldItems).toEqual(["tent"])

        const outbox = yield* Effect.flatMap(BusRepo, (repo) => repo.waiting(10)).pipe(
          Effect.provide(
            BusRepo.layer.pipe(
              Layer.provide(Database.layer({ filename: `${root}/shop/shop.db`, migrations: framework }))
            )
          )
        )

        expect(outbox).toEqual([])
      })
    )
  )
})
