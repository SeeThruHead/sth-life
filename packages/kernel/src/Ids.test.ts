import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { StoreId, UserId, ownStore } from "./Ids.ts"

describe("store ids", () => {
  it("a person's own store is named after them, and nothing but a version 7 id names a store", () => {
    const shane = UserId.make("01900000-0000-7000-8000-000000000001")

    assert.strictEqual(ownStore(shane), StoreId.make("01900000-0000-7000-8000-000000000001"))
    assert.isFalse(Schema.is(StoreId)("someone-else"))
  })
})
