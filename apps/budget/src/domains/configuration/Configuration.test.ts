import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer } from "effect"
import { atNow, breakStoreTable, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { AccountName } from "./Account.ts"
import { BudgetName, Currency } from "./Budget.ts"
import { Configuration } from "./Configuration.ts"
import { ConfigurationRepo } from "./ConfigurationRepo.ts"
import { events } from "./Events.ts"

const TestLayer = Layer.mergeAll(Configuration.layer, ConfigurationRepo.layer).pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")

describe("Configuration", () => {
  it.effect("a store that can't be read is a defect, not a missing budget", () =>
    Effect.gen(function* () {
      yield* atNow
      const configuration = yield* Configuration
      yield* breakStoreTable(userId, "configuration_budget")

      const outcome = yield* configuration.setup(userId).pipe(Effect.exit)
      assert.isTrue(Exit.hasDies(outcome))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an account closed on a device is refused for new transactions", () =>
    Effect.gen(function* () {
      yield* atNow
      const configuration = yield* Configuration
      const repo = yield* ConfigurationRepo
      yield* configuration.createBudget(userId, {
        name: BudgetName.make("Home"),
        currency: Currency.make("CAD"),
        firstMonth: Month.make("2026-10")
      })

      const account = yield* configuration.openAccount(userId, {
        name: AccountName.make("Old Visa"),
        kind: "credit_card",
        onBudget: true
      })

      yield* repo.record(userId, events.accountClosed({ id: account.id }))

      const refused = yield* configuration.requireOpenAccount(userId, account.id).pipe(Effect.flip)
      assert.strictEqual(refused._tag, "AccountClosed")
      assert.strictEqual(refused.message, "That account is closed; reopen it first")
    }).pipe(Effect.provide(TestLayer))
  )
})
