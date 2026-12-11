import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Exit, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { asActor, at, goodBudgetToken, signedIn, TestServices } from "../../../test/support.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Plan from "../plan/handlers.ts"
import { refreshEveryone, scheduledRefresh } from "./scheduled.ts"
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

  yield* budget.remember(userId, { planName: "Old" })

  return Actor.of({ userId })
})

const withSetting = (value: string) =>
  Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ BUDGET_REFRESH: value })))

describe("the scheduled refresh", () => {
  it.effect("refreshes the plan of everyone with a budget connected, carrying on past one that fails", () =>
    Effect.gen(function* () {
      yield* at("2026-10-24T16:00:00Z")
      yield* brokenConnection
      const user = yield* signedIn
      const run = asActor(user)
      yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)

      const before = yield* incomeNames(run)
      assert.deepStrictEqual(before, [])
      yield* refreshEveryone
      const after = yield* incomeNames(run)
      assert.deepStrictEqual(after, ["Income Employer"])
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("runs when the app starts and then at the top of every hour unless BUDGET_REFRESH says otherwise", () =>
    Effect.gen(function* () {
      yield* at("2026-10-24T16:00:00Z")
      const user = yield* signedIn
      const run = asActor(user)

      yield* Layer.build(scheduledRefresh)
      yield* TestClock.adjust("1 second")
      yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)
      const before = yield* incomeNames(run)
      assert.deepStrictEqual(before, [])

      yield* TestClock.adjust("1 hour")
      const refreshed = yield* incomeNames(run).pipe(Effect.repeat({ until: (names) => names.length > 0, times: 1000 }))
      assert.deepStrictEqual(refreshed, ["Income Employer"])
    }).pipe(Effect.scoped, Effect.provide(TestServices))
  )

  it.effect(
    "BUDGET_REFRESH sets the schedule, and a schedule that isn't a cron expression stops the app starting",
    () =>
      Effect.gen(function* () {
        yield* at("2026-10-24T16:00:00Z")
        const user = yield* signedIn
        const run = asActor(user)

        yield* Layer.build(scheduledRefresh).pipe(withSetting("0 5 * * *"))
        yield* TestClock.adjust("1 second")
        yield* BudgetActions.connectBudget.run({ token: goodBudgetToken }).pipe(run)
        yield* TestClock.adjust("1 hour")
        const names = yield* incomeNames(run)
        assert.deepStrictEqual(names, [])

        const broken = yield* Effect.exit(Layer.build(scheduledRefresh).pipe(withSetting("every hour")))
        assert.isTrue(Exit.isFailure(broken))
      }).pipe(Effect.scoped, Effect.provide(TestServices))
  )
})
