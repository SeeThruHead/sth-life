import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Rewards } from "@sth-life/rewards-contract/Remote.ts"
import { Cents, RewardId, RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import { asActor, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { getRewards } from "./handlers.ts"

const reward = (id: string, habitId: string) => ({
  id: RewardId.make(id),
  habitId,
  habitName: habitId,
  amount: Cents.make(100),
  weeks: []
})

const remote = (answering: boolean) =>
  Layer.succeed(
    Rewards,
    Rewards.of({
      overview: () =>
        answering
          ? Effect.succeed({
              unavailable: null,
              rewards: [
                reward("01900000-0000-7000-8000-000000000001", "gym"),
                reward("01900000-0000-7000-8000-000000000002", "read")
              ]
            })
          : Effect.fail(new RewardsRefused({ reason: "Rewards can't be reached right now. Try again." })),
      start: () => Effect.die("not used"),
      change: () => Effect.die("not used"),
      stop: () => Effect.die("not used")
    })
  )

const asked = Effect.fnUntraced(function* (input: { readonly habitId?: string }) {
  yield* atNow
  const actor = yield* signedIn

  return yield* getRewards.run(input).pipe(asActor(actor))
})

describe("habit rewards in Wish Farm", () => {
  it.effect("shows the rewards app's rewards, one habit's on request, and says why when it can't answer", () =>
    Effect.gen(function* () {
      const all = yield* asked({}).pipe(Effect.provide(Layer.merge(TestServices, remote(true))))
      const one = yield* asked({ habitId: "read" }).pipe(Effect.provide(Layer.merge(TestServices, remote(true))))
      const down = yield* asked({}).pipe(Effect.provide(Layer.merge(TestServices, remote(false))))
      const off = yield* asked({}).pipe(Effect.provide(TestServices))

      assert.deepStrictEqual(
        all?.rewards.map((each) => each.habitId),
        ["gym", "read"]
      )
      assert.deepStrictEqual(
        one?.rewards.map((each) => each.habitId),
        ["read"]
      )
      assert.deepStrictEqual(down, { unavailable: "Rewards can't be reached right now. Try again.", rewards: [] })
      assert.isNull(off)
    })
  )
})
