import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer } from "effect"
import { atNow, breakStoreTable, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Configuration } from "./Configuration.ts"

const TestLayer = Configuration.layer.pipe(Layer.provideMerge(Infrastructure))

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")

describe("Configuration", () => {
  it.effect("a store that can't be read is a defect, not a missing budget", () =>
    Effect.gen(function* () {
      yield* atNow
      const configuration = yield* Configuration
      yield* breakStoreTable(userId, "configuration_budget")

      assert.isTrue(Exit.hasDies(yield* configuration.setup(userId).pipe(Effect.exit)))
    }).pipe(Effect.provide(TestLayer))
  )
})
