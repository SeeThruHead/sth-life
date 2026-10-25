import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { asActor, at, goodBudgetToken, signedIn, TestServices } from "../../../test/support.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import { DisplayName, Subject } from "../../domains/identity/Account.ts"
import { Identity } from "../../domains/identity/Identity.ts"
import * as Plan from "../plan/handlers.ts"
import { hourlyRefresh, refreshEveryone } from "./hourly.ts"
import * as BudgetActions from "./handlers.ts"

const incomeNames = Effect.fnUntraced(function* (run: ReturnType<typeof asActor>) {
  const plan = yield* Plan.getPlan.run({}).pipe(run)

  return plan.incomes.map((income) => income.name)
})

const brokenConnection = Effect.gen(function* () {
  const identity = yield* Identity
  const budget = yield* Budget
  const userId = yield* identity.provisionUser({
    subject: Subject.make("pocket-id|someone"),
    displayName: DisplayName.make("Someone")
  })
  yield* budget.remember(userId, { planId: "plan-1", planName: "Old", sealedToken: "not a sealed token" })

  return Actor.of({ userId })
})

describe("the hourly refresh", () => {
  it.effect("refreshes the plan of everyone with a budget connected, carrying on past one that fails", () =>
    Effect.gen(function* () {
      yield* at("2026-10-24T16:00:00Z")
      yield* brokenConnection
      const run = asActor(yield* signedIn)
      yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)

      assert.deepStrictEqual(yield* incomeNames(run), [])
      yield* refreshEveryone
      assert.deepStrictEqual(yield* incomeNames(run), ["Income Employer"])
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("runs when the app starts and then at the top of every hour", () =>
    Effect.gen(function* () {
      yield* at("2026-10-24T16:00:00Z")
      const run = asActor(yield* signedIn)

      yield* Layer.build(hourlyRefresh)
      yield* TestClock.adjust("1 second")
      yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)
      assert.deepStrictEqual(yield* incomeNames(run), [])

      yield* TestClock.adjust("1 hour")
      const refreshed = yield* incomeNames(run).pipe(Effect.repeat({ until: (names) => names.length > 0, times: 1000 }))
      assert.deepStrictEqual(refreshed, ["Income Employer"])
    }).pipe(Effect.scoped, Effect.provide(TestServices))
  )
})
