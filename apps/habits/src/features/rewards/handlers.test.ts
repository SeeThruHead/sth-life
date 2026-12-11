import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Ref } from "effect"
import { Rewards } from "@sth-life/rewards-contract/Remote.ts"
import { Cents, RewardId, RewardsRefused } from "@sth-life/rewards-contract/Rewards.ts"
import type { RewardView } from "@sth-life/rewards-contract/Rewards.ts"
import { asActor, atNow, givenCategory, givenHabit, signedIn, TestServices } from "../../../test/support.ts"
import { HabitId } from "@sth-life/habits-domain/Ids.ts"
import { changeReward, getRewards, startReward, stopReward } from "./handlers.ts"

const rewardId = RewardId.make("01900000-0000-7000-8000-000000000001")

const viewOf = (habitId: string, habitName: string, amount: Cents): RewardView => ({
  id: rewardId,
  habitId,
  habitName,
  amount,
  weeks: []
})

const remote = (calls: Ref.Ref<ReadonlyArray<string>>, unavailable: boolean) =>
  Layer.succeed(
    Rewards,
    Rewards.of({
      overview: (person) =>
        unavailable
          ? Effect.fail(new RewardsRefused({ reason: "Rewards can't be reached right now. Try again." }))
          : Effect.succeed({
              unavailable: null,
              rewards: [viewOf("h-other", "Other", Cents.make(100)), viewOf(person, "Mine", Cents.make(200))]
            }),
      start: (person, starting) =>
        Effect.as(
          Ref.update(calls, (all) => [
            ...all,
            `start ${person} ${starting.habitName} ${starting.amount} ${starting.today}`
          ]),
          viewOf(starting.habitId, starting.habitName, starting.amount)
        ),
      change: (person, id, amount) =>
        Effect.as(
          Ref.update(calls, (all) => [...all, `change ${person} ${id} ${amount}`]),
          viewOf("h", "Gym", amount)
        ),
      stop: (person, id) => Ref.update(calls, (all) => [...all, `stop ${person} ${id}`])
    })
  )

describe("rewards in Habits", () => {
  it.effect("with rewards running, a habit's reward is started, changed and stopped through the rewards app", () =>
    Effect.gen(function* () {
      yield* atNow
      const calls = yield* Ref.make<ReadonlyArray<string>>([])

      const seen = yield* Effect.gen(function* () {
        const actor = yield* signedIn
        const run = asActor(actor)
        const health = yield* givenCategory(actor.userId, "Health")
        const gym = yield* givenHabit(actor.userId, health, "Gym")
        const started = yield* startReward.run({ habitId: gym.id, amount: Cents.make(10000) }).pipe(run)

        const missing = yield* Effect.flip(
          startReward
            .run({ habitId: HabitId.make("01900000-0000-7000-8000-0000000000ff"), amount: Cents.make(100) })
            .pipe(run)
        )

        const changed = yield* changeReward.run({ rewardId, amount: Cents.make(5000) }).pipe(run)
        yield* stopReward.run({ rewardId }).pipe(run)
        const all = yield* getRewards.run({}).pipe(run)
        const one = yield* getRewards.run({ habitId: HabitId.make("01900000-0000-7000-8000-0000000000ee") }).pipe(run)

        return { started, missing: missing.message, changed: changed.amount, all, one }
      }).pipe(Effect.provide(Layer.merge(TestServices, remote(calls, false))))

      assert.deepStrictEqual([seen.started.habitName, seen.started.amount], ["Gym", 10000])
      assert.strictEqual(seen.missing, "That habit isn't here")
      assert.strictEqual(seen.changed, 5000)
      assert.deepStrictEqual(
        seen.all?.rewards.map((reward) => reward.habitName),
        ["Other", "Mine"]
      )
      assert.deepStrictEqual(seen.one?.rewards, [])
      assert.deepStrictEqual(
        (yield* Ref.get(calls)).map((call) => call.split(" ")[0]),
        ["start", "change", "stop"]
      )
      assert.match((yield* Ref.get(calls))[0] ?? "", /^start pocket-id\|shane Gym 10000 2026-10-\d\d$/)
    })
  )

  it.effect("when the rewards app can't answer, Habits says why instead of failing", () =>
    Effect.gen(function* () {
      yield* atNow
      const calls = yield* Ref.make<ReadonlyArray<string>>([])

      const overview = yield* Effect.gen(function* () {
        const actor = yield* signedIn

        return yield* getRewards.run({}).pipe(asActor(actor))
      }).pipe(Effect.provide(Layer.merge(TestServices, remote(calls, true))))

      assert.deepStrictEqual(overview, { unavailable: "Rewards can't be reached right now. Try again.", rewards: [] })
    })
  )

  it.effect("without rewards in the layer graph there are none, and changing one says rewards aren't running", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const health = yield* givenCategory(actor.userId, "Health")
      const gym = yield* givenHabit(actor.userId, health, "Gym")

      const rewards = yield* getRewards.run({}).pipe(run)
      assert.isNull(rewards)
      assert.deepStrictEqual(
        [
          (yield* Effect.flip(startReward.run({ habitId: gym.id, amount: Cents.make(100) }).pipe(run))).message,
          (yield* Effect.flip(changeReward.run({ rewardId, amount: Cents.make(100) }).pipe(run))).message,
          (yield* Effect.flip(stopReward.run({ rewardId }).pipe(run))).message
        ],
        Array.from({ length: 3 }, () => "Rewards aren't running alongside Habits")
      )
    }).pipe(Effect.provide(TestServices))
  )
})
