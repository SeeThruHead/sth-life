import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { AmountInput, money } from "./Amount.ts"

const decode = (text: string) => Schema.decodeOption(AmountInput)(text).pipe(Option.getOrNull)

describe("a reward amount as typed", () => {
  it("reads dollars, with or without a sign and cents, and says what's wrong otherwise", () => {
    assert.deepStrictEqual([decode(" 100 "), decode("$25.5"), decode("0.01")], [10000, 2550, 1])
    assert.deepStrictEqual(
      [Form.messages(AmountInput, "ten"), Form.messages(AmountInput, "0")],
      [["Write an amount in dollars, like 100 or 25.50"], ["Put more than $0 on it"]]
    )
    assert.deepStrictEqual([money(10000), money(2550)], ["$100", "$25.50"])
    assert.strictEqual(Schema.encodeSync(AmountInput)(Schema.decodeSync(AmountInput)("12.5")), "12.50")
  })
})
