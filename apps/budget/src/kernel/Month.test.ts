import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Month, addMonths, monthOf, monthsBetween } from "./Month.ts"

describe("Month", () => {
  it("is a year and month, and stepping across a year end carries the year", () => {
    assert.strictEqual(addMonths(Month.make("2026-12"), 1), "2027-01")
    assert.strictEqual(addMonths(Month.make("2026-01"), -1), "2025-12")
    assert.strictEqual(addMonths(Month.make("2026-02"), 13), "2027-03")
    assert.isFalse(Schema.is(Month)("2026-13"))
  })

  it("a day belongs to its month, and a range of months includes both ends", () => {
    assert.strictEqual(monthOf(Day.make("2026-02-28")), "2026-02")
    assert.deepStrictEqual(
      monthsBetween(Month.make("2026-11"), Month.make("2027-01")),
      ["2026-11", "2026-12", "2027-01"].map((text) => Month.make(text))
    )
    assert.deepStrictEqual(
      monthsBetween(Month.make("2026-03"), Month.make("2026-03")),
      ["2026-03"].map((text) => Month.make(text))
    )
    assert.deepStrictEqual(monthsBetween(Month.make("2026-03"), Month.make("2026-02")), [])
  })
})
