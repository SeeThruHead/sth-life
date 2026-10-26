import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect } from "effect"
import { freshStore, rows } from "../../../test/live.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"
import type { Deferral } from "./Deferral.ts"
import type { Entry } from "./Entry.ts"
import { events } from "./Events.ts"

const habitId = HabitId.make("01900000-0000-7000-8000-0000000000a1")
const deviceId = DeviceId.make("01900000-0000-7000-8000-0000000000d1")
const day = Day.make("2026-10-18")
const id = (n: number) => EntryId.make(`01900000-0000-7000-8000-00000000e00${n}`)
const at = DateTime.makeUnsafe("2026-10-18T16:00:00Z")

const done = (n: number): Entry => ({
  id: id(n),
  habitId,
  kind: "done",
  forDay: day,
  occurredAt: at,
  deviceId,
  retracts: null
})

const undo = (n: number, target: number): Entry => ({ ...done(n), kind: "retracted", retracts: id(target) })

const recorded = (entry: Entry, limit: number | null = 2) =>
  events.entryRecorded({ entry, recordedAt: "2026-10-18T16:00:00.000Z", limit })

describe("tracking events", () => {
  it.effect("a tap counts up to the day's limit, an id is kept once, and a tap with no limit always counts", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(recorded(done(1)), recorded(done(1)), recorded(done(2)), recorded(done(3)), recorded(done(4), null))

      assert.deepStrictEqual(
        rows(store, "SELECT id FROM tracking_entries ORDER BY rowid").map((row) => row["id"]),
        [id(1), id(2), id(4)]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("an undo takes back a tap once, and an undo of nothing or of an undo is dropped", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(
        recorded(done(1)),
        recorded(undo(2, 1), null),
        recorded(undo(3, 1), null),
        recorded(undo(4, 9), null),
        recorded(undo(5, 2), null)
      )

      assert.deepStrictEqual(
        rows(store, "SELECT id, kind, retracts FROM tracking_entries ORDER BY rowid").map((row) => row["id"]),
        [id(1), id(2)]
      )
    }).pipe(Effect.scoped)
  )
})

const deferral = (n: number, withdraws: number | null = null, forDay = day): Deferral => ({
  id: id(n),
  habitId,
  forDay,
  occurredAt: at,
  deviceId,
  withdraws: withdraws === null ? null : id(withdraws)
})

const deferred = (each: Deferral) => events.deferralRecorded({ deferral: each, recordedAt: "2026-10-18T16:00:00.000Z" })

const ids = (store: Effect.Success<typeof freshStore>) =>
  rows(store, "SELECT id FROM tracking_deferrals ORDER BY rowid").map((row) => row["id"])

describe("deferral events", () => {
  it.effect("a day is deferred once, an id is kept once, and another day can be deferred too", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(
        deferred(deferral(1)),
        deferred(deferral(1)),
        deferred(deferral(2)),
        deferred(deferral(3, null, Day.make("2026-10-19")))
      )

      assert.deepStrictEqual(ids(store), [id(1), id(3)])
    }).pipe(Effect.scoped)
  )

  it.effect("a withdrawal takes back a deferral once, and then the day can be deferred again", () =>
    Effect.gen(function* () {
      const store = yield* freshStore

      store.commit(
        deferred(deferral(1)),
        deferred(deferral(2, 1)),
        deferred(deferral(3, 1)),
        deferred(deferral(4, 9)),
        deferred(deferral(5, 2)),
        deferred(deferral(6))
      )

      assert.deepStrictEqual(ids(store), [id(1), id(2), id(6)])
    }).pipe(Effect.scoped)
  )
})
