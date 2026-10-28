import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, Layer, Redacted, Ref } from "effect"
import { Base64Url } from "effect/encoding"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import * as Internal from "@sth-life/framework/Internal.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { WishFarmApi } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { Infrastructure, asActor, atNow, budgetSnapshot, goodBudgetToken, signedIn } from "../../../test/support.ts"
import { declarationWith } from "../../app/Definition.ts"
import { BudgetSource, BudgetUnavailable } from "../../domains/budget/Budget.ts"
import { WishName } from "../../domains/plan/Wish.ts"
import { dollars } from "../../kernel/Money.ts"
import * as Plan from "../plan/handlers.ts"
import * as BudgetActions from "./handlers.ts"
import { fundCurrentWish, internal } from "./fund.ts"

const assigned = Ref.makeUnsafe<ReadonlyArray<string>>([])

const down = Ref.makeUnsafe(false)

const farm = (categoryId: string, name: string) => ({
  categoryId,
  name,
  group: "farm" as const,
  target: null,
  balance: dollars(0),
  months: []
})

const FakeYnab = Layer.succeed(
  BudgetSource,
  BudgetSource.of({
    kind: "ynab",
    connect: () => Effect.succeed({ planName: "PAYEE" }),
    disconnect: () => Effect.void,
    snapshot: () =>
      Effect.flatMap(Ref.get(down), (isDown) =>
        isDown
          ? Effect.fail(new BudgetUnavailable({ reason: "YNAB is down" }))
          : Effect.succeed({
              ...budgetSnapshot,
              wishCategories: [farm("c-tablet", "Tablet"), farm("c-fhsa", "FHSA 2026")]
            })
      ),
    apply: () => Effect.void,
    assign: (person, assigning) =>
      Ref.update(assigned, (all) => [
        ...all,
        `${person} ${assigning.commandId} ${assigning.categoryId} ${assigning.month} ${assigning.change}`
      ])
  })
)

const TestYnab = Life.services(
  declarationWith(
    Layer.mergeAll(FakeYnab, Vault.layer(Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 3)))))
  ),
  Passwords.bun
).pipe(Layer.provideMerge(Infrastructure))

const shane = Internal.Person.make("pocket-id|shane")

const fund = (commandId: string, kind: "treat" | "saving") =>
  fundCurrentWish({ person: shane, commandId, kind, amount: 25000, fromCategoryId: "c-reward" })

const reasons = <A, E extends { readonly reason: string }, R>(attempt: Effect.Effect<A, E, R>) =>
  Effect.map(Effect.flip(attempt), (error) => error.reason)

const setUp = Effect.gen(function* () {
  yield* Ref.set(assigned, [])
  yield* Ref.set(down, false)
  yield* atNow
  const actor = yield* signedIn
  const run = asActor(actor)
  yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)
  const tablet = yield* Plan.addWish
    .run({ name: WishName.make("Tablet"), cost: { _tag: "Fixed", amount: dollars(1200) } })
    .pipe(run)
  yield* Plan.addWish
    .run({ name: WishName.make("FHSA 2026"), cost: { _tag: "Fixed", amount: dollars(16000) }, kind: "saving" })
    .pipe(run)

  return { run, tablet }
})

describe("funding the wish Wish Farm is funding now", () => {
  it.effect(
    "moves the money from the given category to that wish's, keyed by the command, and a retry funds the same wish",
    () =>
      Effect.gen(function* () {
        const { run, tablet } = yield* setUp
        const treat = yield* fund("week-1:treat", "treat")
        yield* Plan.addWish
          .run({ name: WishName.make("Kayak"), cost: { _tag: "Fixed", amount: dollars(900) } })
          .pipe(run)
        const wishes = (yield* Plan.getPlan.run({}).pipe(run)).wishes
        yield* Plan.reorderWishes.run({ order: wishes.toReversed().map((wish) => wish.id) }).pipe(run)
        const again = yield* fund("week-1:treat", "treat")
        const saving = yield* fund("week-1:saving", "saving")

        assert.deepStrictEqual(
          [treat, again, saving],
          [{ wishName: "Tablet" }, { wishName: "Tablet" }, { wishName: "FHSA 2026" }]
        )
        assert.strictEqual(tablet.name, "Tablet")
        assert.deepStrictEqual(yield* Ref.get(assigned), [
          "pocket-id|shane week-1:treat:from c-reward 2026-10-01 -250000",
          "pocket-id|shane week-1:treat:to c-tablet 2026-10-01 250000",
          "pocket-id|shane week-1:treat:from c-reward 2026-10-01 -250000",
          "pocket-id|shane week-1:treat:to c-tablet 2026-10-01 250000",
          "pocket-id|shane week-1:saving:from c-reward 2026-10-01 -250000",
          "pocket-id|shane week-1:saving:to c-fhsa 2026-10-01 250000"
        ])
      }).pipe(Effect.provide(TestYnab))
  )

  it.effect(
    "refuses, saying why, when the person isn't here, nothing of that kind is being funded, or the wish has no category",
    () =>
      Effect.gen(function* () {
        const { run } = yield* setUp
        const stranger = yield* reasons(
          fundCurrentWish({
            person: Internal.Person.make("habits/password|shane"),
            commandId: "c1",
            kind: "treat",
            amount: 100,
            fromCategoryId: "c-reward"
          })
        )
        const unknown = yield* reasons(
          fundCurrentWish({
            person: Internal.Person.make("pocket-id|nobody"),
            commandId: "c2",
            kind: "treat",
            amount: 100,
            fromCategoryId: "c-reward"
          })
        )
        const identity = yield* Identity
        yield* identity.provisionUser({
          subject: Subject.make("pocket-id|empty"),
          displayName: DisplayName.make("Empty")
        })
        const nothing = yield* reasons(
          fundCurrentWish({
            person: Internal.Person.make("pocket-id|empty"),
            commandId: "c3",
            kind: "treat",
            amount: 100,
            fromCategoryId: "c-reward"
          })
        )
        yield* Plan.addWish
          .run({ name: WishName.make("Boat"), cost: { _tag: "Fixed", amount: dollars(9000) }, kind: "saving" })
          .pipe(run)
        const wishes = (yield* Plan.getPlan.run({}).pipe(run)).wishes
        yield* Plan.reorderWishes.run({ order: wishes.toReversed().map((wish) => wish.id) }).pipe(run)
        const homeless = yield* reasons(fund("c4", "saving"))
        yield* Ref.set(down, true)
        const unreachable = yield* reasons(fund("c7", "treat"))
        yield* Ref.set(down, false)
        yield* fund("c6", "treat")
        yield* BudgetActions.disconnectBudget.run({}).pipe(run)
        const unconnected = yield* reasons(fund("c5", "treat"))
        const retriedAfterDisconnect = yield* reasons(fund("c6", "treat"))

        assert.deepStrictEqual(
          [stranger, unknown, nothing, homeless, unreachable, unconnected, retriedAfterDisconnect],
          [
            "that person doesn't use Wish Farm",
            "that person doesn't use Wish Farm",
            "no treat is being funded",
            "Boat has no category in the Wish Farm group",
            "YNAB is down",
            "no budget is connected",
            "no budget is connected"
          ]
        )
      }).pipe(Effect.provide(TestYnab))
  )

  it.effect("other units reach it over the internal path with the suite's key", () =>
    Effect.gen(function* () {
      yield* setUp
      const context = yield* Effect.context<Layer.Success<typeof TestYnab>>()
      const settings = ConfigProvider.layer(
        ConfigProvider.fromUnknown({ SUITE_INTERNAL_KEY: "k", SUITE_PEERS: "wish-farm=http://wish-farm.test" })
      )
      const { handler, dispose } = HttpRouter.toWebHandler(
        internal.pipe(Layer.provide([settings, BunServices.layer, Layer.succeedContext(context)])),
        { disableLogger: true }
      )
      yield* Effect.addFinalizer(() => Effect.promise(dispose))
      const throughHandler = Layer.succeed(HttpClient.HttpClient)(
        HttpClient.make((request, url) =>
          Effect.promise(async () => {
            const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
            const answer = await handler(new Request(url, { method: request.method, headers: request.headers, body }))

            return HttpClientResponse.fromWeb(request, answer)
          })
        )
      )
      const wishFarm = yield* Internal.client("wish-farm", WishFarmApi).pipe(
        Effect.provide(Layer.mergeAll(throughHandler, settings))
      )

      assert.deepStrictEqual(
        yield* wishFarm.FundCurrentWish({
          person: shane,
          commandId: "week-2:treat",
          kind: "treat",
          amount: 1000,
          fromCategoryId: "c-reward"
        }),
        { wishName: "Tablet" }
      )
    }).pipe(Effect.scoped, Effect.provide(TestYnab))
  )
})
