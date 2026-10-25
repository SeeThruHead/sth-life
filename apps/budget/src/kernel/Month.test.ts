import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Month, addMonths } from "./Month.ts"

describe("Month", () => {
  it("is a year and month, and stepping across a year end carries the year", () => {
    assert.strictEqual(addMonths(Month.make("2026-12"), 1), "2027-01")
    assert.strictEqual(addMonths(Month.make("2026-01"), -1), "2025-12")
    assert.strictEqual(addMonths(Month.make("2026-02"), 13), "2027-03")
    assert.isFalse(Schema.is(Month)("2026-13"))
  })
})
