import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, Layer, Ref, Schedule } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import { BudgetApi, BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import { Bus } from "@sth-life/framework/Bus.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { HabitWeekScored, publisher } from "@sth-life/habits-contract/Events.ts"
import { RewardsApi } from "@sth-life/rewards-slice/Api.ts"
import { WishFarmApi, WishFarmRefused } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { EventId } from "@sth-life/kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { RpcClient, RpcSerialization } from "effect/rpc"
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

const refuse = (person: string) => person.includes("refused")

const BudgetFake = BudgetApi.toLayer({
  Connect: () => Effect.die("not used"),
  Disconnect: () => Effect.die("not used"),
  Connection: ({ person }) =>
    person.includes("down")
      ? Effect.die("the connector broke")
      : Effect.succeed(person.includes("nobody") ? null : { planName: "PAYEE" }),
  Categories: () => Effect.die("not used"),
  Accounts: () => Effect.die("not used"),
  CurrentMonth: ({ person }) =>
    refuse(person)
      ? Effect.fail(new BudgetRefused({ reason: "no budget is connected" }))
      : Effect.succeed({ month: "2026-10-01", to_be_budgeted: 300000 }),
  MonthOf: () => Effect.die("not used"),
  Scheduled: () => Effect.die("not used"),
  Transactions: () => Effect.die("not used"),
  SetTarget: () => Effect.die("not used"),
  MoveCategory: () => Effect.die("not used"),
  Unschedule: () => Effect.die("not used"),
  EnsureCategory: ({ group, name }) => Effect.succeed({ categoryId: `${group}/${name}` }),
  Assign: ({ change }) => Effect.succeed({ assigned: change })
})

const WishFarmFake = WishFarmApi.toLayer({
  HoldTreat: () => Effect.die("not used"),
  SettleHold: () => Effect.die("not used"),
  FundCurrentWish: ({ kind, person }) =>
    refuse(person)
      ? Effect.fail(new WishFarmRefused({ reason: "no treat is being funded" }))
      : Effect.succeed({ wishName: kind === "treat" ? "Tablet" : "FHSA" })
})

const budgetServer = HttpRouter.toWebHandler(
  Internal.serve(BudgetApi, BudgetFake).pipe(Layer.provide([settings(""), BunServices.layer])),
  { disableLogger: true }
)

const wishFarmServer = HttpRouter.toWebHandler(
  Internal.serve(WishFarmApi, WishFarmFake).pipe(Layer.provide([settings(""), BunServices.layer])),
  { disableLogger: true }
)

const servers: Record<string, (request: Request) => Promise<Response>> = {
  "y.test": budgetServer.handler,
  "w.test": wishFarmServer.handler
}

const toPeer = (request: Request) =>
  (servers[new URL(request.url).host] ?? (() => Promise.resolve(new Response("gone", { status: 502 }))))(request)

const livePeers = (peers: string) => LivePeers.layer.pipe(Layer.provide([settings(peers), through(toPeer)]))

describe("the rewards unit", () => {
  it.effect("reaches YNAB and Wish Farm through their contracts, and tells refusals from outages", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const answers = yield* Effect.all({
        connected: peers.connected(shane),
        nobody: peers.connected("https://id.example/|nobody"),
        month: peers.currentMonth(shane),
        refusedMonth: Effect.flip(peers.currentMonth("https://id.example/|refused")),
        category: peers.ensureCategory(shane, "c1"),
        assigned: peers.assign({ person: shane, commandId: "c2", categoryId: "x", month: "2026-10-01", change: 5 }),
        funded: peers.fund({ person: shane, commandId: "c3", kind: "saving", amount: 5, fromCategoryId: "x" }),
        refusedFund: Effect.flip(
          peers.fund({
            person: "https://id.example/|refused",
            commandId: "c4",
            kind: "treat",
            amount: 5,
            fromCategoryId: "x"
          })
        ),
        down: Effect.flip(peers.connected("https://id.example/|down"))
      })

      assert.deepStrictEqual(peers.missing, [])
      assert.deepStrictEqual(
        [
          answers.connected,
          answers.nobody,
          answers.down.message,
          answers.month,
          answers.category,
          answers.assigned,
          answers.funded
        ],
        [
          true,
          false,
          "YNAB can't be reached right now",
          { month: "2026-10-01", readyToAssign: 300000 },
          "Wish Farm/Habit reward",
          undefined,
          "FHSA"
        ]
      )
      assert.deepStrictEqual(
        [answers.refusedMonth._tag, answers.refusedMonth.message, answers.refusedFund.message],
        ["Refused", "no budget is connected", "no treat is being funded"]
      )
    }).pipe(Effect.provide(livePeers("habits=http://h.test,wish-farm=http://w.test,ynab=http://y.test")))
  )

  it.effect("a unit that answers with garbage is an outage, not a refusal", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const broken = yield* Effect.flip(peers.currentMonth(shane))

      assert.deepStrictEqual([broken._tag, broken.message], ["Unreachable", "YNAB can't be reached right now"])
    }).pipe(Effect.provide(livePeers("ynab=http://broken.test")))
  )

  it.effect("names the units that aren't running, and says so when called", () =>
    Effect.gen(function* () {
      const peers = yield* Peers
      const reasons = yield* Effect.all([
        Effect.flip(peers.connected(shane)),
        Effect.flip(peers.fund({ person: shane, commandId: "c", kind: "treat", amount: 5, fromCategoryId: "x" }))
      ])

      assert.deepStrictEqual(peers.missing, ["Habits", "Wish Farm", "YNAB"])
      assert.deepStrictEqual(
        reasons.map((reason) => reason.message),
        ["YNAB isn't running in this suite", "Wish Farm isn't running in this suite"]
      )
    }).pipe(
      Effect.provide(
        LivePeers.layer.pipe(Layer.provide([ConfigProvider.layer(ConfigProvider.fromUnknown({})), through(toPeer)]))
      )
    )
  )

  it.live(
    "serves the slice to its hosts, hears Habits' week scores on the bus, and drives runs in the background",
    () =>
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
          handler(new Request("http://rewards.test/healthz")).then((r) => r.text())
        )
        const asHost = through((request) => {
          const headers = new Headers(request.headers)
          headers.set("x-suite-key", "k")
          headers.set("x-suite-person", shane)

          return handler(new Request(request, { headers }))
        })
        const client = yield* RpcClient.make(RewardsApi).pipe(
          Effect.provide(
            RpcClient.layerProtocolHttp({ url: "http://rewards.test/internal/slice" }).pipe(
              Layer.provide([RpcSerialization.layerNdjson, asHost])
            )
          )
        )
        const reward = yield* client.StartReward({ habitId: "h-gym", habitName: "Gym", today: Day.make("2026-10-28") })
        const bus = yield* Bus
        const waiting = Effect.gen(function* () {
          const overview = yield* client.GetOverview()

          return overview.rewards[0]?.weeks.map((week) => week.state).join(",")
        })
        yield* waiting.pipe(
          Effect.repeat({ schedule: Schedule.spaced("10 millis"), until: (states) => states === "waiting" }),
          Effect.timeout("5 seconds")
        )
        yield* bus.append(publisher, [
          {
            id: EventId.make("01900000-0000-7000-8000-0000000000aa"),
            topic: HabitWeekScored.name,
            payload: JSON.stringify({
              person: shane,
              habitId: "h-gym",
              habitName: "Gym",
              week: "2026-10-25",
              score: 1
            }),
            at: "2026-11-02T07:00:00.000Z"
          }
        ])
        const settled = yield* waiting.pipe(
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
