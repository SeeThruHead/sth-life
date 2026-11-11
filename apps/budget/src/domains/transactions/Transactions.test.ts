import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer } from "effect"
import { atNow, breakStoreTable, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Transactions } from "./Transactions.ts"

const TestLayer = Transactions.layer.pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")

describe("Transactions", () => {
  it.effect("a store that can't be read is a defect, not an empty payee list", () =>
    Effect.gen(function* () {
      yield* atNow
      const transactions = yield* Transactions
      yield* breakStoreTable(userId, "transactions_payees")

      const outcome = yield* transactions.payees(userId).pipe(Effect.exit)
      assert.isTrue(Exit.hasDies(outcome))
    }).pipe(Effect.provide(TestLayer))
  )
})
