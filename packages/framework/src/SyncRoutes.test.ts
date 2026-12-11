import { assert, describe, it } from "@effect/vitest"
import { EventSequenceNumber } from "@livestore/common/schema"
import type { LiveStoreEvent } from "@livestore/common/schema"
import { Effect, Exit, Fiber, Layer, Stream } from "effect"
import { RpcTest } from "effect/rpc"
import { TestClock } from "effect/testing"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { someone } from "../test/support.ts"
import { Authenticated } from "./Auth.ts"
import * as Database from "./Database.ts"
import { EventLog } from "./EventLog.ts"
import { EventLogRepo } from "./EventLogRepo.ts"
import { migrations } from "./migrations.ts"
import { Sync } from "./SyncProtocol.ts"
import { StoreId, ownStore } from "@sth-life/kernel/Ids.ts"
import { StoreAccess } from "./StoreAccess.ts"
import { handlers, withHeartbeat } from "./SyncRoutes.ts"

const event = (seq: number): LiveStoreEvent.Global.Encoded => ({
  name: "v1.Test",
  args: { seq },
  seqNum: EventSequenceNumber.Global.make(seq),
  parentSeqNum: EventSequenceNumber.Global.make(seq - 1),
  clientId: "phone",
  sessionId: "session"
})

const signedIn = Layer.succeed(Authenticated)(
  Authenticated.of((effect) => Effect.provideService(effect, Actor, someone))
)

const Server = Layer.mergeAll(handlers, signedIn).pipe(
  Layer.provide(EventLog.layer),
  Layer.provide(EventLogRepo.layer),
  Layer.provide(Database.layer({ filename: ":memory:", migrations }))
)

const mine = ownStore(someone.userId)
const elsewhere = StoreId.make("01900000-0000-7000-8000-00000000e15e")
const secondBudget = StoreId.make("01900000-0000-7000-8000-000000000b02")

describe("SyncRoutes", () => {
  it.effect("pushes to and pulls from the caller's own store, and refuses anyone else's", () =>
    Effect.gen(function* () {
      const client = yield* RpcTest.makeClient(Sync)

      const pushed = yield* client.Push({ storeId: mine, batch: [event(1)] })
      const pages = yield* Stream.runCollect(client.Pull({ storeId: mine, after: 0, live: false }))
      const live = yield* client.Pull({ storeId: mine, after: 0, live: true }).pipe(Stream.take(1), Stream.runCollect)
      const pushElsewhere = yield* Effect.exit(client.Push({ storeId: elsewhere, batch: [event(1)] }))

      const pullElsewhere = yield* Effect.exit(
        Stream.runCollect(client.Pull({ storeId: elsewhere, after: 0, live: false }))
      )

      assert.strictEqual(pushed.head, 1)
      assert.deepStrictEqual(
        pages.flatMap((page) => page.batch.map((each) => each.seqNum)),
        [1]
      )
      assert.deepStrictEqual(
        live.flatMap((page) => page.batch.map((each) => each.seqNum)),
        [1]
      )
      assert.isTrue(Exit.isFailure(pushElsewhere))
      assert.isTrue(Exit.isFailure(pullElsewhere))
    }).pipe(Effect.scoped, Effect.provide(Server))
  )

  it.effect("an app can let a person reach more stores than their own", () =>
    Effect.gen(function* () {
      const client = yield* RpcTest.makeClient(Sync)

      const pushed = yield* client.Push({ storeId: secondBudget, batch: [event(1)] })
      const refused = yield* Effect.exit(client.Push({ storeId: elsewhere, batch: [event(1)] }))

      assert.strictEqual(pushed.head, 1)
      assert.isTrue(Exit.isFailure(refused))
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Server.pipe(
          Layer.provide(
            Layer.succeed(StoreAccess, {
              owns: (userId, storeId) => Effect.succeed(userId === someone.userId && storeId === secondBudget)
            })
          )
        )
      )
    )
  )

  it.effect("a quiet live pull gets an empty page every 5 seconds, so proxies don't close it", () =>
    Effect.gen(function* () {
      const pulling = yield* Effect.forkChild(
        Stream.runCollect(withHeartbeat(Stream.never, "server-1").pipe(Stream.take(3)))
      )

      yield* Effect.yieldNow
      yield* TestClock.adjust("5 seconds")
      yield* TestClock.adjust("5 seconds")
      const pages = yield* Fiber.join(pulling)

      assert.deepStrictEqual(
        pages.map((page) => [page.batch.length, page.backendId]),
        [
          [0, "server-1"],
          [0, "server-1"],
          [0, "server-1"]
        ]
      )
    })
  )

  it.effect("the heartbeat stops when the pull ends", () =>
    Effect.gen(function* () {
      const pages = yield* Stream.runCollect(withHeartbeat(Stream.empty, "server-1"))

      assert.isAtMost(pages.length, 1)
    })
  )
})
