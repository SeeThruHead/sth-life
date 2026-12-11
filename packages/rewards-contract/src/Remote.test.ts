import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import * as Internal from "@sth-life/framework/Internal.ts"
import { Person } from "@sth-life/framework/Person.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Rewards, remote } from "./Remote.ts"
import { Cents, RewardId, RewardsApi, RewardsRefused } from "./Rewards.ts"

const settings = (peers: string) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_INTERNAL_KEY: "k", SUITE_PEERS: peers }))

const gym = {
  id: RewardId.make("01900000-0000-7000-8000-000000000001"),
  habitId: "h-gym",
  habitName: "Gym",
  amount: Cents.make(10000),
  weeks: []
}

const Fake = RewardsApi.toLayer({
  GetOverview: ({ person }) =>
    person.includes("down") ? Effect.die("rewards broke") : Effect.succeed({ unavailable: null, rewards: [gym] }),
  StartReward: () => Effect.fail(new RewardsRefused({ reason: "Gym already has a reward" })),
  ChangeReward: ({ amount }) => Effect.succeed({ ...gym, amount }),
  StopReward: () => Effect.void
})

const server = HttpRouter.toWebHandler(
  Internal.serve(RewardsApi, Fake).pipe(Layer.provide([settings(""), BunServices.layer])),
  { disableLogger: true }
)

const through = Layer.succeed(HttpClient.HttpClient)(
  HttpClient.make((request, url) =>
    Effect.promise(async () => {
      const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null

      const answer =
        url.host === "broken.test"
          ? new Response("gone", { status: 502 })
          : await server.handler(new Request(url, { method: request.method, headers: request.headers, body }))

      return HttpClientResponse.fromWeb(request, answer)
    })
  )
)

const shane = Person.make("https://id.example/|shane")

describe("reaching the rewards unit from another app", () => {
  it.effect("passes calls through, keeps the unit's refusals and turns anything else into one reason", () =>
    Effect.gen(function* () {
      const rewards = yield* Rewards
      const overview = yield* rewards.overview(shane)

      const refused = yield* Effect.flip(
        rewards.start(shane, {
          habitId: "h-gym",
          habitName: "Gym",
          amount: Cents.make(100),
          today: Day.make("2026-10-28")
        })
      )

      const changed = yield* rewards.change(shane, gym.id, Cents.make(5000))
      yield* rewards.stop(shane, gym.id)
      const broke = yield* Effect.flip(rewards.overview(Person.make("https://id.example/|down")))

      assert.deepStrictEqual(overview.rewards, [gym])
      assert.deepStrictEqual(
        [refused.message, broke.message],
        ["Gym already has a reward", "Rewards can't be reached right now. Try again."]
      )
      assert.strictEqual(changed.amount, 5000)
    }).pipe(
      Effect.scoped,
      Effect.provide(remote.pipe(Layer.provide([through, settings("rewards=http://rewards.test")])))
    )
  )

  it.effect("a unit that answers with garbage can't be reached", () =>
    Effect.gen(function* () {
      const rewards = yield* Rewards

      assert.strictEqual(
        (yield* Effect.flip(rewards.stop(shane, gym.id))).message,
        "Rewards can't be reached right now. Try again."
      )
    }).pipe(
      Effect.scoped,
      Effect.provide(remote.pipe(Layer.provide([through, settings("rewards=http://broken.test")])))
    )
  )
})
