import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Share, ratioOf, shareOf } from "./Ratio.ts"

describe("Ratio", () => {
  it("a ratio can be anything finite, and there is none of nothing", () => {
    assert.strictEqual(ratioOf(-21, 100), -0.21)
    assert.strictEqual(ratioOf(110, 100), 1.1)
    assert.isNull(ratioOf(5, 0))
  })

  it("a share stays between none and all", () => {
    assert.strictEqual(shareOf(25, 100), 0.25)
    assert.strictEqual(shareOf(120, 100), 1)
    assert.strictEqual(shareOf(-5, 100), 0)
    assert.strictEqual(shareOf(5, 0), 0)
    assert.isFalse(Schema.is(Share)(1.5))
  })
})
