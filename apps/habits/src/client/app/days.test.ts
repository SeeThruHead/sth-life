import { assert, describe, it } from "@effect/vitest"
import { DateTime, Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Today } from "@sth-life/kernel/Today.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { LocalLog } from "../api/LocalLog.ts"
import * as LocalDays from "../api/LocalDays.ts"

const someone = UserId.make("01900000-0000-7000-8000-0000000000aa")

const NothingSaved = Layer.succeed(LocalLog)(
  LocalLog.of({
    deviceId: Effect.die("no device id in this test"),
    profile: Effect.succeedNone,
    saveProfile: () => Effect.void
  })
)

const at = (iso: string) => TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(iso)))

describe("the phone's day before its profile is saved", () => {
  it.effect("is the day the server gives a new user, Toronto's with the 2 a.m. cutoff, not the UTC day", () =>
    Effect.gen(function* () {
      const days = yield* Today

      yield* at("2026-10-21T05:30:00Z")
      const beforeCutoff = yield* days.of(someone)
      yield* at("2026-10-21T06:30:00Z")
      const afterCutoff = yield* days.of(someone)

      assert.deepStrictEqual([beforeCutoff, afterCutoff], ["2026-10-20", "2026-10-21"])
    }).pipe(Effect.provide(LocalDays.layer.pipe(Layer.provide(NothingSaved))))
  )
})
