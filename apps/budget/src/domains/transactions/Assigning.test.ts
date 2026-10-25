import { assert, describe, it } from "@effect/vitest"
import { Option } from "effect"
import { dollars } from "../../kernel/Money.ts"
import { assignedFrom, typedAmount } from "./Assigning.ts"

const current = dollars(200)

describe("Assigning", () => {
  it("an amount typed in the assigned cell replaces it, and clearing it assigns nothing", () => {
    assert.deepStrictEqual(assignedFrom("350", current), Option.some(dollars(350)))
    assert.deepStrictEqual(assignedFrom(" 12.5 ", current), Option.some(dollars(12.5)))
    assert.deepStrictEqual(assignedFrom("", current), Option.some(dollars(0)))
  })

  it("starting with an operator works from what is assigned now", () => {
    assert.deepStrictEqual(assignedFrom("+50", current), Option.some(dollars(250)))
    assert.deepStrictEqual(assignedFrom("- 25", current), Option.some(dollars(175)))
    assert.deepStrictEqual(assignedFrom("*2", current), Option.some(dollars(400)))
    assert.deepStrictEqual(assignedFrom("/4", current), Option.some(dollars(50)))
  })

  it("nonsense and dividing by zero leave the cell as it was", () => {
    assert.deepStrictEqual(assignedFrom("/0", current), Option.none())
    assert.deepStrictEqual(assignedFrom("+", current), Option.none())
    assert.deepStrictEqual(assignedFrom(".", current), Option.none())
    assert.deepStrictEqual(assignedFrom("1.2.3", current), Option.none())
  })

  it("only digits, one decimal point, and one leading operator and space can be typed", () => {
    assert.strictEqual(typedAmount("$1,250.50"), "1250.50")
    assert.strictEqual(typedAmount("+ 5a0"), "+ 50")
    assert.strictEqual(typedAmount("1+2 3"), "123")
    assert.strictEqual(typedAmount("1.2.3"), "1.23")
  })
})
