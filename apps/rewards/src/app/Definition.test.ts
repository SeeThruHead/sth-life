import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, Layer, Ref, Schedule } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import { Bus } from "@sth-life/framework/Bus.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { HabitWeekScored, publisher } from "@sth-life/habits-contract/Events.ts"
import { Cents, RewardsApi } from "@sth-life/rewards-contract/Rewards.ts"
import { WishFarmApi, WishFarmRefused } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { EventId } from "@sth-life/kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Storage, busFor, calm, fakePeers } from "../../test/support.ts"
import type { World } from "../../test/support.ts"
import { Peers } from "../features/rewards/peers.ts"
import { definition, unitWith } from "./Definition.ts"
import * as LivePeers from "./Peers.ts"

const settings = (peers: string) =>
  ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_INTERNAL_KEY: "k", SUITE_PEERS: peers }))

const through = (handler: (request: Request) => Promise<Response>) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request, url) =>
      Effect.promise(async () => {
        const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
        const answer = await handler(new Request(url, { method: request.method, headers: request.headers, body }))

        return HttpClientResponse.fromWeb(request, answer)
      })
    )
  )

const shane = Internal.Person.make("https://id.example/|shane")

const holdFor = (person: string, amount: number) => {
  if (person.includes("refused")) return Effect.fail(new WishFarmRefused({ reason: "no budget is connected" }))
  if (person.includes("down")) return Effect.die("Wish Farm broke")

  return Effect.succeed({ held: amount, wishName: "Tablet" })
}

const WishFarmFake = WishFarmApi.toLayer({
  FundCurrentWish: () => Effect.die("not used"),
  HoldTreat: ({ person, amount }) => holdFor(person, amount),
  SettleHold: ({ perfect }) =>
    Effect.succeed({ amount: 5, to: perfect ? ("treat" as const) : ("saving" as const), wishName: "Tablet" })
})

const wishFarmServer = HttpRouter.toWebHandler(
  Internal.serve(WishFarmApi, WishFarmFake).pipe(Layer.provide([settings(""), BunServices.layer])),
  { disableLogger: true }
)

const toPeer = (request: Request): Promise<Response> =>
  new URL(request.url).host === "w.test"
    ? wishFarmServer.handler(request)
    : Promise.resolve(new Response("gone", { status: 502 }))

const livePeers = (peers: string) => LivePeers.layer.pipe(Layer.provide([settings(peers), through(toPeer)]))

const nobodyRunning = LivePeers.layer.pipe(
  Layer.provide([ConfigProvider.layer(ConfigProvider.fromUnknown({})), through(toPeer)])
)

describe("the rewards unit", () => {
  it.effect("holds and settles through Wish Farm's contract, and tells refusals from outages", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const held = yield* peers.hold({ person: shane, holdId: "h1", amount: 5 })
      const settled = yield* peers.settle({ person: shane, holdId: "h1", perfect: false })
      const refused = yield* Effect.flip(peers.hold({ person: "https://id.example/|refused", holdId: "h2", amount: 5 }))
      const broke = yield* Effect.flip(peers.hold({ person: "https://id.example/|down", holdId: "h3", amount: 5 }))

      assert.deepStrictEqual(peers.missing, [])
      assert.deepStrictEqual(
        [held, settled],
        [
          { held: 5, wishName: "Tablet" },
          { amount: 5, to: "saving", wishName: "Tablet" }
        ]
      )
      assert.deepStrictEqual(
        [refused._tag, refused.message, broke._tag, broke.message],
        ["Refused", "no budget is connected", "Unreachable", "Wish Farm can't be reached right now"]
      )
    }).pipe(Effect.provide(livePeers("habits=http://h.test,wish-farm=http://w.test")))
  )

  it.effect("a unit that answers with garbage is an outage, not a refusal", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const broken = yield* Effect.flip(peers.settle({ person: shane, holdId: "h", perfect: true }))

      assert.deepStrictEqual([broken._tag, broken.message], ["Unreachable", "Wish Farm can't be reached right now"])
    }).pipe(Effect.provide(livePeers("wish-farm=http://broken.test")))
  )

  it.effect("names the units that aren't running, and says so when called", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const reason = yield* Effect.flip(peers.hold({ person: shane, holdId: "h", amount: 5 }))

      assert.deepStrictEqual(peers.missing, ["Habits", "Wish Farm"])
      assert.strictEqual(reason.message, "Wish Farm isn't running in this suite")
    }).pipe(Effect.provide(nobodyRunning))
  )

  it.live("answers other units on the internal path, hears Habits' week scores on the bus, and drives runs", () =>
    Effect.gen(function* () {
      const world = yield* Ref.make<World>(calm)
      const context = yield* Effect.context<Layer.Success<typeof busFor>>()
      const { handler, dispose } = HttpRouter.toWebHandler(
        unitWith(fakePeers(world), "10 millis").pipe(
          Layer.provide([
            Storage,
            settings("rewards=http://rewards.test"),
            BunServices.layer,
            Layer.succeedContext(context)
          ])
        ),
        { disableLogger: true }
      )
      yield* Effect.addFinalizer(() => Effect.promise(dispose))
      const health = yield* Effect.promise(() =>
        handler(new Request("http://rewards.test/healthz")).then((answer) => answer.text())
      )
      const client = yield* Internal.client("rewards", RewardsApi).pipe(
        Effect.provide(Layer.mergeAll(through(handler), settings("rewards=http://rewards.test")))
      )
      const reward = yield* client.StartReward({
        person: shane,
        habitId: "h-gym",
        habitName: "Gym",
        amount: Cents.make(10000),
        today: Day.make("2026-10-28")
      })
      const bus = yield* Bus
      const weeks = Effect.map(client.GetOverview({ person: shane }), (overview) =>
        (overview.rewards[0]?.weeks ?? []).map((week) => week.state).join(",")
      )
      yield* weeks.pipe(
        Effect.repeat({ schedule: Schedule.spaced("10 millis"), until: (states) => states === "waiting" }),
        Effect.timeout("5 seconds")
      )
      yield* bus.append(publisher, [
        {
          id: EventId.make("01900000-0000-7000-8000-0000000000aa"),
          topic: HabitWeekScored.name,
          payload: JSON.stringify({ person: shane, habitId: "h-gym", habitName: "Gym", week: "2026-10-25", score: 1 }),
          at: "2026-11-02T07:00:00.000Z"
        }
      ])
      const settled = yield* weeks.pipe(
        Effect.repeat({ schedule: Schedule.spaced("10 millis"), until: (states) => states === "waiting,treat" }),
        Effect.timeout("5 seconds")
      )

      assert.strictEqual(health, "ok")
      assert.strictEqual(reward.habitName, "Gym")
      assert.strictEqual(settled, "waiting,treat")
      assert.strictEqual(definition.name, "rewards")
    }).pipe(Effect.scoped, Effect.provide(busFor))
  )
})
