import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { events, schema } from "../test/live.ts"
import { Infrastructure } from "../test/support.ts"
import { EventLog } from "./EventLog.ts"
import { EventLogRepo } from "./EventLogRepo.ts"
import { commit, encoded, storeOf } from "./Live.ts"
import * as ServerStores from "./ServerStores.ts"
import { StoreId } from "@sth-life/kernel/Ids.ts"

const budget1 = StoreId.make("01900000-0000-7000-8000-000000000b01")
const budget2 = StoreId.make("01900000-0000-7000-8000-000000000b02")

const TestLayer = ServerStores.layer(schema).pipe(
  Layer.provideMerge(EventLog.layer),
  Layer.provide(EventLogRepo.layer),
  Layer.provide(Infrastructure)
)

const pushed = Effect.fnUntraced(
  function* (storeId: StoreId, expected: number) {
    const log = yield* EventLog
    yield* TestClock.adjust("50 millis")
    const head = yield* log.head(storeId)

    if (head < expected) return yield* Effect.fail(head)

    return head
  },
  Effect.retry({ times: 40 })
)

describe("ServerStores", () => {
  it.effect("opens one store per id, keeps it open, and pushes what is committed to the event log", () =>
    Effect.gen(function* () {
      const first = yield* storeOf(budget1)
      const again = yield* storeOf(budget1)
      const other = yield* storeOf(budget2)

      yield* commit(first, events.noteAdded({ id: "n1", text: "hello" }))

      assert.strictEqual(first, again)
      assert.notStrictEqual(first, other)
      const pushedCount = yield* pushed(budget1, 1)
      assert.strictEqual(pushedCount, 1)
      const head = yield* (yield* EventLog).head(budget2)
      assert.strictEqual(head, 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an event can be encoded for the log the way LiveStore stores it", () =>
    Effect.gen(function* () {
      const event = yield* encoded(events.noteAdded, { id: "n1", text: "hello" })

      assert.deepStrictEqual(event, { name: "v1.NoteAdded", args: { id: "n1", text: "hello" } })
    })
  )
})
