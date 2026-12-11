import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Layer, Option, Redacted, Ref } from "effect"
import { SqlClient } from "effect/sql"
import { Base64Url } from "effect/encoding"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { atNow, breakTable, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { signedDollars } from "../../kernel/Money.ts"
import { Budget, BudgetSource, BudgetUnavailable } from "./Budget.ts"
import { BudgetRepo } from "./BudgetRepo.ts"

const userId = UserId.make("01900000-0000-7000-8000-000000000001")
const stranger = UserId.make("01900000-0000-7000-8000-000000000002")

const snapshot = {
  cash: signedDollars(5.26),
  completeGroupId: null,
  accounts: [],
  schedules: [],
  targets: [],
  wishCategories: [],
  categories: [],
  lines: [],
  held: []
}

const refused = new BudgetUnavailable({ reason: "YNAB refused the token" })

class Calls extends Context.Service<Calls, Ref.Ref<ReadonlyArray<string>>>()("wish-farm/test/Calls") {}

const record = (call: string) =>
  Effect.flatMap(Effect.service(Calls), (calls) => Ref.update(calls, (all) => [...all, call]))

const sourceRecording = (down: boolean) =>
  Layer.effect(
    BudgetSource,
    Effect.map(Effect.context<Calls>(), (context) =>
      BudgetSource.of({
        kind: "ynab",
        ensureCategory: () => Effect.die("not used"),
        connect: (person, token) =>
          token === "bad"
            ? Effect.fail(refused)
            : Effect.as(record(`connect ${person} ${token}`), { planName: "PAYEE" }).pipe(
                Effect.provideContext(context)
              ),
        disconnect: (person) =>
          down
            ? Effect.fail(new BudgetUnavailable({ reason: "down" }))
            : record(`disconnect ${person}`).pipe(Effect.provideContext(context)),
        snapshot: (person) => Effect.as(record(`snapshot ${person}`), snapshot).pipe(Effect.provideContext(context)),
        apply: (person, change) => record(`apply ${person} ${change._tag}`).pipe(Effect.provideContext(context)),
        assign: (person, assigning) =>
          record(
            `assign ${person} ${assigning.commandId} ${assigning.categoryId} ${assigning.month} ${assigning.change}`
          ).pipe(Effect.provideContext(context))
      })
    )
  )

const people = Layer.succeed(
  ActorResolver,
  ActorResolver.of({
    fromApiToken: () => Effect.succeedNone,
    fromSession: () => Effect.succeedNone,
    userOf: () => Effect.succeedNone,
    subjectOf: (id) => Effect.succeed(id === userId ? Option.some("https://id.example/|shane") : Option.none())
  })
)

const key = Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 7)))

const layer = (down = false) =>
  Budget.layerNoDeps.pipe(
    Layer.provide([BudgetRepo.layer, sourceRecording(down), Vault.layer(key), people]),
    Layer.provideMerge(Vault.layer(key)),
    Layer.provideMerge(Layer.effect(Calls, Ref.make<ReadonlyArray<string>>([]))),
    Layer.provideMerge(Infrastructure)
  )

const calls = Effect.flatMap(Effect.service(Calls), Ref.get)

const withBudget = <A, E, R>(body: Effect.Effect<A, E, R>, down = false) => body.pipe(Effect.provide(layer(down)))

const shane = "https://id.example/|shane"

describe("the budget connection", () => {
  it.effect("connecting goes through the budget connector for this person, and Wish Farm keeps no token", () =>
    withBudget(
      Effect.gen(function* () {
        yield* atNow
        const budget = yield* Budget
        const verified = yield* budget.verify(userId, "good")
        const connected = yield* budget.remember(userId, verified)
        const sql = yield* SqlClient.SqlClient
        const stored = yield* sql<{ readonly sealed_token: string }>`SELECT sealed_token FROM budget_connections`
        const read = yield* budget.snapshot(userId, null)
        yield* budget.apply(userId, { _tag: "Unschedule", id: "s1", name: "Tablet" })
        yield* budget.disconnect(userId)

        assert.deepStrictEqual(connected, {
          source: "ynab",
          planName: "PAYEE",
          connectedAt: "2026-10-24T16:00:00.000Z",
          keepInStep: false,
          lastSync: null
        })
        assert.strictEqual(stored[0]?.sealed_token, "")
        assert.deepStrictEqual(read, Option.some(snapshot))
        const sourceCalls = yield* calls
        assert.deepStrictEqual(sourceCalls, [
          `connect ${shane} good`,
          `snapshot ${shane}`,
          `apply ${shane} Unschedule`,
          `disconnect ${shane}`
        ])
        const connection = yield* budget.connection(userId)
        assert.isTrue(Option.isNone(connection))
        const latest = yield* budget.snapshot(userId, null)
        assert.isTrue(Option.isNone(latest))
        assert.strictEqual(
          (yield* Effect.flip(budget.apply(userId, { _tag: "Unschedule", id: "s1", name: "Tablet" }))).reason,
          "no budget is connected"
        )
        assert.strictEqual(
          (yield* Effect.flip(budget.ensureCategory(userId, { commandId: "c", group: "g", name: "n" }))).reason,
          "no budget is connected"
        )
      })
    )
  )

  it.effect("a refused token, or a person this app can't name, isn't connected", () =>
    withBudget(
      Effect.gen(function* () {
        const budget = yield* Budget
        const bad = yield* Effect.flip(budget.verify(userId, "bad"))
        const unknown = yield* Effect.flip(budget.verify(stranger, "good"))

        assert.deepStrictEqual(
          [bad.message, unknown.message],
          [
            "The budget can't be reached: YNAB refused the token",
            "The budget can't be reached: that person isn't known here"
          ]
        )
      })
    )
  )

  it.effect("a token Wish Farm stored before the connector is handed to it once, then forgotten", () =>
    withBudget(
      Effect.gen(function* () {
        const budget = yield* Budget
        const vault = yield* Vault
        const sql = yield* SqlClient.SqlClient
        const sealed = yield* vault.seal("ynab-token-123")
        yield* sql`INSERT INTO budget_connections (user_id, source, plan_id, plan_name, sealed_token, connected_at) VALUES (${userId}, 'ynab', 'p-latest', 'PAYEE', ${sealed}, '2026-10-24')`
        const before = yield* budget.tokenHolders
        yield* budget.handOver(userId)
        yield* budget.handOver(userId)
        yield* budget.handOver(stranger)

        assert.deepStrictEqual(before, [userId])
        const tokenHolders = yield* budget.tokenHolders
        assert.deepStrictEqual(tokenHolders, [])
        const sourceCalls = yield* calls
        assert.deepStrictEqual(sourceCalls, [`connect ${shane} ynab-token-123`])
        const connection = yield* budget.connection(userId)
        assert.isTrue(Option.isSome(connection))
      })
    )
  )

  it.effect("a stored token that can't be opened stays, and the hand-over says why", () =>
    withBudget(
      Effect.gen(function* () {
        const budget = yield* Budget
        const sql = yield* SqlClient.SqlClient
        yield* sql`INSERT INTO budget_connections (user_id, source, plan_id, plan_name, sealed_token, connected_at) VALUES (${userId}, 'ynab', 'p-latest', 'PAYEE', 'garbage', '2026-10-24')`

        assert.strictEqual(
          (yield* Effect.flip(budget.handOver(userId))).message,
          "The budget can't be reached: The stored token can't be read: it isn't base64url"
        )
        const tokenHolders = yield* budget.tokenHolders
        assert.deepStrictEqual(tokenHolders, [userId])
      })
    )
  )

  it.effect("disconnecting forgets the budget here even when the connector can't be reached", () =>
    withBudget(
      Effect.gen(function* () {
        const budget = yield* Budget
        yield* budget.remember(userId, { planName: "PAYEE" })
        yield* budget.disconnect(userId)

        const connection = yield* budget.connection(userId)
        assert.isTrue(Option.isNone(connection))
      }),
      true
    )
  )

  it.effect("a broken store is a defect, not a budget problem", () =>
    withBudget(
      Effect.gen(function* () {
        const budget = yield* Budget
        yield* breakTable("budget_connections")

        const exits = yield* Effect.all([
          Effect.exit(budget.connection(userId)),
          Effect.exit(budget.disconnect(userId)),
          Effect.exit(budget.snapshot(userId, null)),
          Effect.exit(budget.tokenHolders),
          Effect.exit(budget.handOver(userId))
        ])

        assert.isTrue(exits.every((exit) => exit._tag === "Failure"))
      })
    )
  )
})
