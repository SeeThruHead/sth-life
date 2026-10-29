import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Ref } from "effect"
import { TestClock } from "effect/testing"
import { RpcTest } from "effect/rpc"
import { Person } from "@sth-life/framework/Internal.ts"
import { Caller, SliceCaller } from "@sth-life/framework/Slice.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { RewardsApi } from "@sth-life/rewards-slice/Api.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { atNow, calm, servicesFor } from "../../../test/support.ts"
import type { World } from "../../../test/support.ts"
import { RewardsHandlers, notConnected, notShared } from "./handlers.ts"
import { scored } from "./scores.ts"

const shane = Person.make("https://id.example/|shane")

const callerAs = (person: Person) =>
  Layer.succeed(
    SliceCaller,
    SliceCaller.of((effect) => Effect.provideService(effect, Caller, Caller.of({ person })))
  )

const slice = (world: Ref.Ref<World>, person: Person = shane) =>
  RpcTest.makeClient(RewardsApi).pipe(
    Effect.provide(Layer.mergeAll(RewardsHandlers, callerAs(person)).pipe(Layer.provideMerge(servicesFor(world))))
  )

const withWorld = (start: Partial<World> = {}) => Ref.make<World>({ ...calm, ...start })

const today = Day.make("2026-10-28")

const gym = { habitId: "h-gym", habitName: "Gym", today }

const reasonOf = <A, E extends { readonly message: string }, R>(attempt: Effect.Effect<A, E, R>) =>
  Effect.map(Effect.flip(attempt), (error) => error.message)

const states = (overview: {
  readonly rewards: ReadonlyArray<{
    readonly weeks: ReadonlyArray<{
      readonly week: string
      readonly state: string
      readonly wishName: string | null
      readonly note: string | null
    }>
  }>
}) =>
  overview.rewards.flatMap((reward) =>
    reward.weeks.map((week) => [week.week, week.state, week.wishName ?? week.note ?? ""].join(" ").trim())
  )

const environment = (world: Ref.Ref<World>) => Layer.mergeAll(servicesFor(world))

const scoredAs = (week: string, score: number) =>
  scored({ person: shane, habitId: "h-gym", habitName: "Gym", week: Day.make(week), score })

const tryAs = Effect.fnUntraced(function* (attempt: { readonly world: Partial<World>; readonly person: Person }) {
  const world = yield* withWorld(attempt.world)

  return yield* Effect.gen(function* () {
    const client = yield* slice(world, attempt.person)
    const overview = yield* client.GetOverview()
    const refused = yield* reasonOf(client.StartReward(gym))

    return [overview.unavailable, refused]
  }).pipe(Effect.scoped, Effect.provide(environment(world)))
})

const weekAfter = Effect.fnUntraced(function* (start: Partial<World>, score: number) {
  const world = yield* withWorld(start)

  return yield* Effect.gen(function* () {
    const client = yield* slice(world)
    const workflows = yield* Workflows
    yield* client.StartReward(gym)
    yield* workflows.resumeDue
    yield* scoredAs("2026-10-25", score)
    yield* workflows.resumeDue

    return states(yield* client.GetOverview()).at(-1)
  }).pipe(Effect.scoped, Effect.provide(environment(world)))
})

describe("habit rewards", () => {
  it.effect(
    "a reward holds $250 each week, pays a perfect week to the treat and any other week to the saving, and starts the next week",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const world = yield* withWorld()
        const run = Effect.provide(environment(world))
        const program = Effect.gen(function* () {
          const client = yield* slice(world)
          const workflows = yield* Workflows
          const empty = yield* client.GetOverview()
          const started = yield* client.StartReward(gym)
          const twice = yield* reasonOf(client.StartReward(gym))
          yield* workflows.resumeDue
          const holding = yield* client.GetOverview()
          yield* scoredAs("2026-10-25", 1)
          yield* workflows.resumeDue
          yield* scoredAs("2026-11-01", 0.86)
          yield* scoredAs("2026-11-01", 0.86)
          yield* workflows.resumeDue
          const paid = yield* client.GetOverview()
          yield* client.StopReward({ rewardId: started.id })
          yield* scoredAs("2026-11-08", 1)
          yield* workflows.resumeDue
          const stopped = yield* client.GetOverview()
          const stopAgain = yield* reasonOf(client.StopReward({ rewardId: started.id }))

          return { empty, started, twice, holding, paid, stopped, stopAgain }
        })
        const seen = yield* run(Effect.scoped(program))

        assert.deepStrictEqual(seen.empty, { unavailable: null, rewards: [] })
        assert.deepStrictEqual(states({ rewards: [seen.started] }), ["2026-10-25 holding"])
        assert.strictEqual(seen.twice, "Gym already has a reward")
        assert.deepStrictEqual(states(seen.holding), ["2026-10-25 waiting"])
        assert.deepStrictEqual(states(seen.paid), [
          "2026-11-08 waiting",
          "2026-11-01 saving FHSA 2026",
          "2026-10-25 treat Tablet"
        ])
        assert.deepStrictEqual(seen.stopped.rewards, [])
        assert.strictEqual(seen.stopAgain, "That reward isn't running")
        const run1 = `${seen.started.id}:2026-10-25`
        const run2 = `${seen.started.id}:2026-11-01`
        const run3 = `${seen.started.id}:2026-11-08`
        assert.deepStrictEqual((yield* Ref.get(world)).calls, [
          `category ${shane} ${run1}:category`,
          `assign ${shane} ${run1}:hold c-reward 2026-10-01 250000`,
          `fund ${shane} ${run1}:pay:treat treat 25000 c-reward`,
          `category ${shane} ${run2}:category`,
          `assign ${shane} ${run2}:hold c-reward 2026-10-01 250000`,
          `fund ${shane} ${run2}:pay:saving saving 25000 c-reward`,
          `category ${shane} ${run3}:category`,
          `assign ${shane} ${run3}:hold c-reward 2026-10-01 250000`,
          `fund ${shane} ${run3}:pay:treat treat 25000 c-reward`
        ])
      })
  )

  it.effect("rewards say why they can't be used, and don't start", () =>
    Effect.gen(function* () {
      yield* atNow
      const tries = yield* Effect.forEach(
        [
          { world: {}, person: Person.make("habits/password|shane") },
          { world: { missing: ["Wish Farm", "YNAB"] }, person: shane },
          { world: { connected: false }, person: shane },
          { world: { connected: "unreachable" as const }, person: shane }
        ],
        tryAs
      )

      assert.deepStrictEqual(tries, [
        [notShared, notShared],
        [
          "Rewards need Wish Farm and YNAB running alongside them.",
          "Rewards need Wish Farm and YNAB running alongside them."
        ],
        [notConnected, notConnected],
        ["YNAB can't be reached right now. Try again.", "YNAB can't be reached right now. Try again."]
      ])
    })
  )

  it.effect("a week that can't be held doesn't count, and pay falls back to the other wish, or stays put", () =>
    Effect.gen(function* () {
      yield* atNow
      const weeks = yield* Effect.all([
        weekAfter({ month: 10000 }, 1),
        weekAfter({ month: "refused" }, 1),
        weekAfter({ refuseCategory: true }, 1),
        weekAfter({ refuseAssign: true }, 1),
        weekAfter({ refuseFund: ["treat"] }, 1),
        weekAfter({ refuseFund: ["treat", "saving"] }, 0)
      ])

      assert.deepStrictEqual(weeks, [
        "2026-10-25 skipped there wasn't enough in Ready to Assign",
        "2026-10-25 skipped YNAB isn't connected",
        "2026-10-25 skipped YNAB won't make categories",
        "2026-10-25 skipped YNAB refused the change",
        "2026-10-25 saving FHSA 2026",
        "2026-10-25 kept no treat is being funded"
      ])
    })
  )

  it.effect("when YNAB can't be reached the week says it's trying again, and holds once it can", () =>
    Effect.gen(function* () {
      yield* atNow
      const world = yield* withWorld({ unreachableAssigns: 1 })
      const seen = yield* Effect.gen(function* () {
        const client = yield* slice(world)
        const workflows = yield* Workflows
        yield* client.StartReward(gym)
        yield* workflows.resumeDue
        const stuck = states(yield* client.GetOverview())
        yield* TestClock.adjust("31 seconds")
        yield* workflows.resumeDue

        return { stuck, held: states(yield* client.GetOverview()) }
      }).pipe(Effect.scoped, Effect.provide(environment(world)))

      assert.deepStrictEqual(seen, {
        stuck: ["2026-10-25 stuck Unreachable: YNAB can't be reached right now"],
        held: ["2026-10-25 waiting"]
      })
    })
  )
})
