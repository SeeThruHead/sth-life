import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { RpcTest } from "effect/rpc"
import { Person } from "@sth-life/framework/Person.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { Cents, RewardsApi } from "@sth-life/rewards-contract/Rewards.ts"
import type { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { atNow, calm, servicesFor } from "../../../test/support.ts"
import type { World } from "../../../test/support.ts"
import { RewardsHandlers, notShared } from "./handlers.ts"
import { scored } from "./scores.ts"

const shane = Person.make("https://id.example/|shane")

const client = RpcTest.makeClient(RewardsApi)

const withWorld = (start: Partial<World> = {}) => Ref.make<World>({ ...calm, ...start })

const inWorld = (world: Ref.Ref<World>) => Effect.provide(RewardsHandlers.pipe(Layer.provideMerge(servicesFor(world))))

const today = Day.make("2026-10-28")

const gym = { person: shane, habitId: "h-gym", habitName: "Gym", amount: Cents.make(10000), today }

const reasonOf = <A, E extends { readonly message: string }, R>(attempt: Effect.Effect<A, E, R>) =>
  Effect.map(Effect.flip(attempt), (error) => error.message)

const states = (overview: Overview) =>
  overview.rewards.flatMap((reward) =>
    reward.weeks.map((week) =>
      [week.week, week.state, String(week.amount), week.wishName ?? week.note ?? ""].join(" ").trim()
    )
  )

const scoredAs = (week: string, score: number) =>
  scored({ person: shane, habitId: "h-gym", habitName: "Gym", week: Day.make(week), score })

const tryAs = Effect.fnUntraced(function* (attempt: { readonly world: Partial<World>; readonly person: Person }) {
  const world = yield* withWorld(attempt.world)

  return yield* Effect.gen(function* () {
    const rewards = yield* client
    const overview = yield* rewards.GetOverview({ person: attempt.person })
    const refused = yield* reasonOf(rewards.StartReward({ ...gym, person: attempt.person }))

    return [overview.unavailable, refused]
  }).pipe(Effect.scoped, inWorld(world))
})

const firstWeekWith = Effect.fnUntraced(function* (start: Partial<World>, score: number) {
  const world = yield* withWorld(start)

  return yield* Effect.gen(function* () {
    const rewards = yield* client
    const workflows = yield* Workflows
    yield* rewards.StartReward(gym)
    yield* workflows.resumeDue
    yield* scoredAs("2026-10-25", score)
    yield* workflows.resumeDue

    const overview = yield* rewards.GetOverview({ person: shane })

    return states(overview).at(-1)
  }).pipe(Effect.scoped, inWorld(world))
})

describe("habit rewards", () => {
  it.effect(
    "each week holds the reward's amount of the treat, sends it back to the treat on a perfect week or to the saving otherwise, and starts the next week",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const world = yield* withWorld()

        const seen = yield* Effect.gen(function* () {
          const rewards = yield* client
          const workflows = yield* Workflows
          const empty = yield* rewards.GetOverview({ person: shane })
          const started = yield* rewards.StartReward(gym)
          const twice = yield* reasonOf(rewards.StartReward(gym))
          yield* workflows.resumeDue
          const holding = yield* rewards.GetOverview({ person: shane })
          yield* scoredAs("2026-10-25", 1)
          yield* workflows.resumeDue
          const changed = yield* rewards.ChangeReward({ person: shane, rewardId: started.id, amount: Cents.make(5000) })
          yield* scoredAs("2026-11-01", 0.86)
          yield* scoredAs("2026-11-01", 0.86)
          yield* workflows.resumeDue
          const settled = yield* rewards.GetOverview({ person: shane })
          yield* rewards.StopReward({ person: shane, rewardId: started.id })
          yield* scoredAs("2026-11-08", 1)
          yield* workflows.resumeDue
          const stopped = yield* rewards.GetOverview({ person: shane })
          const stopAgain = yield* reasonOf(rewards.StopReward({ person: shane, rewardId: started.id }))

          const changeStopped = yield* reasonOf(
            rewards.ChangeReward({ person: shane, rewardId: started.id, amount: Cents.make(100) })
          )

          return { empty, started, twice, holding, changed, settled, stopped, stopAgain, changeStopped }
        }).pipe(Effect.scoped, inWorld(world))

        assert.deepStrictEqual(seen.empty, { unavailable: null, rewards: [] })
        assert.deepStrictEqual(states({ unavailable: null, rewards: [seen.started] }), ["2026-10-25 holding 0"])
        assert.strictEqual(seen.twice, "Gym already has a reward")
        assert.deepStrictEqual(states(seen.holding), ["2026-10-25 waiting 10000 Tablet"])
        assert.strictEqual(seen.changed.amount, 5000)
        assert.deepStrictEqual(states(seen.settled), [
          "2026-11-08 waiting 5000 Tablet",
          "2026-11-01 saving 10000 FHSA 2026",
          "2026-10-25 treat 10000 Tablet"
        ])
        assert.deepStrictEqual(seen.stopped.rewards, [])
        assert.deepStrictEqual(
          [seen.stopAgain, seen.changeStopped],
          ["That reward isn't running", "That reward isn't running"]
        )
        const run = (week: string) => `${seen.started.id}:${week}`
        assert.deepStrictEqual((yield* Ref.get(world)).calls, [
          `hold ${shane} ${run("2026-10-25")} 10000`,
          `settle ${shane} ${run("2026-10-25")} true`,
          `hold ${shane} ${run("2026-11-01")} 10000`,
          `settle ${shane} ${run("2026-11-01")} false`,
          `hold ${shane} ${run("2026-11-08")} 5000`,
          `settle ${shane} ${run("2026-11-08")} true`
        ])
      })
  )

  it.effect("rewards say why they can't be used, and don't start", () =>
    Effect.gen(function* () {
      yield* atNow

      const tries = yield* Effect.forEach(
        [
          { world: {}, person: Person.make("habits/password|shane") },
          { world: { missing: ["Wish Farm"] }, person: shane }
        ],
        tryAs
      )

      assert.deepStrictEqual(tries, [
        [notShared, notShared],
        ["Rewards need Wish Farm running alongside them.", "Rewards need Wish Farm running alongside them."]
      ])
    })
  )

  it.effect("a week with nothing to hold says why and waits for nothing", () =>
    Effect.gen(function* () {
      yield* atNow

      const weeks = yield* Effect.all([
        firstWeekWith({ treat: { name: "Tablet", balance: 0 } }, 1),
        firstWeekWith({ treat: null }, 1),
        firstWeekWith({ refuseHold: "no budget is connected" }, 1)
      ])

      assert.deepStrictEqual(weeks, [
        "2026-10-25 nothing 0 Tablet had nothing to hold",
        "2026-10-25 nothing 0 no treat was being funded",
        "2026-10-25 nothing 0 no budget is connected"
      ])
    })
  )

  it.effect(
    "when Wish Farm can't be reached at the end of the week, the week says it's trying again and settles once it can",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const world = yield* withWorld({ unreachableSettles: 1 })

        const seen = yield* Effect.gen(function* () {
          const rewards = yield* client
          const workflows = yield* Workflows
          yield* rewards.StartReward(gym)
          yield* workflows.resumeDue
          yield* scoredAs("2026-10-25", 1)
          yield* workflows.resumeDue
          const stuckOverview = yield* rewards.GetOverview({ person: shane })
          const stuck = states(stuckOverview)
          yield* TestClock.adjust("31 seconds")
          yield* workflows.resumeDue
          const settledOverview = yield* rewards.GetOverview({ person: shane })

          return { stuck, settled: states(settledOverview) }
        }).pipe(Effect.scoped, inWorld(world))

        assert.deepStrictEqual(seen, {
          stuck: [
            "2026-11-01 waiting 10000 Tablet",
            "2026-10-25 stuck 10000 Unreachable: Wish Farm can't be reached right now"
          ],
          settled: ["2026-11-01 waiting 10000 Tablet", "2026-10-25 treat 10000 Tablet"]
        })
      })
  )
})
