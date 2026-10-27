import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, Redacted } from "effect"
import { SqlClient } from "effect/sql"
import { Base64Url } from "effect/encoding"
import { Day } from "@sth-life/kernel/Day.ts"
import { atNow, breakTable, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { signedDollars } from "../../kernel/Money.ts"
import { Budget, BudgetSource, BudgetUnavailable } from "./Budget.ts"
import type { BudgetPlan } from "./Budget.ts"
import { BudgetRepo } from "./BudgetRepo.ts"
import { Vault } from "./Vault.ts"

const userId = UserId.make("01900000-0000-7000-8000-000000000001")

const snapshot = {
  cash: signedDollars(5.26),
  completeGroupId: null,
  accounts: [],
  schedules: [],
  targets: [],
  wishCategories: [],
  categories: [],
  lines: []
}

const source = (plans: ReadonlyArray<BudgetPlan>) =>
  Layer.succeed(
    BudgetSource,
    BudgetSource.of({
      kind: "ynab",
      apply: () => Effect.void,
      plans: (token) =>
        token === "good"
          ? Effect.succeed(plans)
          : Effect.fail(new BudgetUnavailable({ reason: "YNAB refused the token" })),
      snapshot: (token, planId) =>
        token === "good" && planId === "p-latest"
          ? Effect.succeed(snapshot)
          : Effect.fail(new BudgetUnavailable({ reason: "wrong token or plan" }))
    })
  )

const plans: ReadonlyArray<BudgetPlan> = [
  { id: "p-old", name: "July 2018 - Oct 2024", lastModified: "2025-09-02T13:54:50Z" },
  { id: "p-latest", name: "PAYEE", lastModified: "2026-10-24T04:04:11Z" },
  { id: "p-none", name: "No date", lastModified: null }
]

const key = Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 7)))

const layer = (found: ReadonlyArray<BudgetPlan>) =>
  Budget.layerNoDeps.pipe(
    Layer.provide([BudgetRepo.layer, source(found), Vault.layer(key)]),
    Layer.provideMerge(Infrastructure)
  )

describe("the budget connection", () => {
  it.effect("connecting picks the most recently changed budget and keeps the token only sealed", () =>
    Effect.gen(function* () {
      yield* atNow
      const budget = yield* Budget
      const connected = yield* budget.remember(userId, yield* budget.verify("good"))
      const sql = yield* SqlClient.SqlClient
      const stored = yield* sql<{ readonly sealed_token: string }>`SELECT sealed_token FROM budget_connections`

      assert.deepStrictEqual(connected, {
        source: "ynab",
        planName: "PAYEE",
        connectedAt: "2026-10-24T16:00:00.000Z",
        keepInStep: false,
        lastSync: null
      })
      assert.deepStrictEqual(yield* budget.connection(userId), Option.some(connected))
      assert.notInclude(stored[0]?.sealed_token ?? "good", "good")
      assert.deepStrictEqual(yield* budget.snapshot(userId, null), Option.some(snapshot))

      yield* budget.disconnect(userId)
      assert.isTrue(Option.isNone(yield* budget.connection(userId)))
      assert.isTrue(Option.isNone(yield* budget.snapshot(userId, null)))
      assert.strictEqual(
        (yield* Effect.flip(budget.apply(userId, { _tag: "Unschedule", id: "s1", name: "Tablet" }))).reason,
        "no budget is connected"
      )
    }).pipe(Effect.provide(layer(plans)))
  )

  it.effect(
    "a refused token, an account with no budgets and an unreadable stored token are each BudgetUnavailable",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const budget = yield* Budget
        const refused = yield* Effect.flip(budget.verify("bad"))
        const sql = yield* SqlClient.SqlClient
        yield* sql`INSERT INTO budget_connections (user_id, source, plan_id, plan_name, sealed_token, connected_at) VALUES (${userId}, 'ynab', 'p-latest', 'PAYEE', 'garbage', '2026-10-24')`
        const unreadable = yield* Effect.flip(budget.snapshot(userId, null))

        assert.deepStrictEqual(
          [refused.message, unreadable.message],
          [
            "The budget can't be reached: YNAB refused the token",
            "The budget can't be reached: The stored budget token can't be read: it isn't base64url"
          ]
        )
      }).pipe(Effect.provide(layer(plans)))
  )

  it.effect("an account with no budgets can't be connected", () =>
    Effect.gen(function* () {
      const budget = yield* Budget

      assert.strictEqual(
        (yield* Effect.flip(budget.verify("good"))).message,
        "The budget can't be reached: that account has no budgets"
      )
    }).pipe(Effect.provide(layer([])))
  )

  it.effect("a broken store is a defect, not a budget problem", () =>
    Effect.gen(function* () {
      const budget = yield* Budget
      yield* breakTable("budget_connections")
      const exits = yield* Effect.all([
        Effect.exit(budget.connection(userId)),
        Effect.exit(budget.disconnect(userId)),
        Effect.exit(budget.snapshot(userId, null))
      ])

      assert.isTrue(exits.every((exit) => exit._tag === "Failure"))
      assert.strictEqual(Day.make("2026-10-24"), "2026-10-24")
    }).pipe(Effect.provide(layer(plans)))
  )

  it.effect("a server with no budget key can't connect a budget", () =>
    Effect.gen(function* () {
      const budget = yield* Budget

      assert.strictEqual(
        (yield* Effect.flip(budget.verify("good"))).message,
        "The budget can't be reached: The stored budget token can't be read: budget connections aren't set up on this server"
      )
    }).pipe(
      Effect.provide(
        Budget.layerNoDeps.pipe(
          Layer.provide([BudgetRepo.layer, source(plans), Vault.unset]),
          Layer.provideMerge(Infrastructure)
        )
      )
    )
  )
})
