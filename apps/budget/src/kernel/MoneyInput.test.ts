import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { dollars } from "./Money.ts"
import { MoneyInput, SignedMoneyInput, moneyText } from "./MoneyInput.ts"

describe("MoneyInput", () => {
  it("reads typed dollars into milliunits, and says what's wrong with anything else", () => {
    assert.strictEqual(Schema.decodeSync(MoneyInput)(" $1,140.50 "), dollars(1140.5))
    assert.strictEqual(Schema.encodeSync(MoneyInput)(dollars(600)), "600.00")
    assert.throws(() => Schema.decodeSync(MoneyInput)(""), /Enter an amount/)
    assert.throws(() => Schema.decodeSync(MoneyInput)("12.345"), /Enter an amount like/)
    assert.strictEqual(moneyText(dollars(80)), "80.00")
    assert.strictEqual(Schema.decodeSync(SignedMoneyInput)("-$1,200"), dollars(-1200))
    assert.strictEqual(Schema.encodeSync(SignedMoneyInput)(dollars(-5)), "-5.00")
    assert.throws(() => Schema.decodeSync(SignedMoneyInput)("--1"), /Enter an amount like 1,140 or -152.50/)
  })
})
