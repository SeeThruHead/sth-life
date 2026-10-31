import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import { CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { MovedAmount, MoveToItself, assignedFrom, endKey, endOf, moveEnds, sameEnd, typedAmount } from "./Assigning.ts"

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

  it("money moves a positive amount between two different places", () => {
    const rent = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-000000000001") }
    const food = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-000000000002") }
    const ready = { _tag: "ReadyToAssign" as const }
    assert.isTrue(sameEnd(rent, rent))
    assert.isTrue(sameEnd(ready, ready))
    assert.isFalse(sameEnd(rent, food))
    assert.isFalse(sameEnd(ready, rent))
    assert.isTrue(Schema.is(MovedAmount)(dollars(5)))
    assert.isFalse(Schema.is(MovedAmount)(dollars(0)))
    assert.strictEqual(new MoveToItself().message, "Money moves between two different places")
  })
})

describe("which way money moves", () => {
  it("an overspent category takes from the other end; one with money gives to it; ends read back from their keys", () => {
    const here = CategoryId.make("01900000-0000-7000-8000-c00000000001")
    const there = CategoryId.make("01900000-0000-7000-8000-c00000000002")
    const ready = { _tag: "ReadyToAssign" } as const

    assert.deepStrictEqual(moveEnds(dollars(-5), here, ready), {
      from: ready,
      to: { _tag: "Category", categoryId: here }
    })
    assert.deepStrictEqual(moveEnds(dollars(5), here, ready), {
      from: { _tag: "Category", categoryId: here },
      to: ready
    })
    assert.deepStrictEqual(
      [endOf(endKey(ready)), endOf(endKey({ _tag: "Category", categoryId: there }))],
      [ready, { _tag: "Category", categoryId: there }]
    )
  })
})
