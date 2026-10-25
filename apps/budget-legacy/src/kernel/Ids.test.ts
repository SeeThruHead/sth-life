import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import * as Ids from "./Ids.ts"

const id = "01900000-0000-7000-8000-000000000001"

describe("Ids", () => {
  it("every budget id is a version 7 UUID, and nothing else passes", () => {
    const schemas = [
      Ids.UserId,
      Ids.BudgetId,
      Ids.AccountId,
      Ids.CategoryGroupId,
      Ids.CategoryId,
      Ids.PayeeId,
      Ids.TransactionId,
      Ids.ScheduledTransactionId,
      Ids.DeviceId,
      Ids.SessionId,
      Ids.ApiTokenId
    ]

    assert.isTrue(schemas.every((schema) => Schema.is(schema)(id)))
    assert.isTrue(schemas.every((schema) => !Schema.is(schema)("not-an-id")))
  })
})
