import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Milliunits, dollars, milliunits } from "./Money.ts"

describe("Money", () => {
  it("is a whole number of milliunits, a thousand to the dollar", () => {
    assert.strictEqual(dollars(1823), 1823000)
    assert.strictEqual(dollars(-15.5), -15500)
    assert.strictEqual(milliunits(12.6), 13)
    assert.isFalse(Schema.is(Milliunits)(1.5))
  })
})
