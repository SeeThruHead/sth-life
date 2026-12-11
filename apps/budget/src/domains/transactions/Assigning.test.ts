import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import { CategoryId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { dollars } from "../../kernel/Money.ts"
import {
  MovedAmount,
  MoveToItself,
  assignedFrom,
  coverMoves,
  endKey,
  endOf,
  heldAhead,
  moveEnds,
  sameEnd,
  shortTotal,
  typedAmount,
  pressedKey
} from "./Assigning.ts"
import type { KeypadKey } from "./Assigning.ts"

const current = dollars(200)

describe("Assigning", () => {
  it("an amount typed in the assigned cell replaces it, and clearing it assigns nothing", () => {
    assert.deepStrictEqual(assignedFrom("350", current), Option.some(dollars(350)))
    assert.deepStrictEqual(assignedFrom(" 12.5 ", current), Option.some(dollars(12.5)))
    assert.deepStrictEqual(assignedFrom("", current), Option.some(dollars(0)))
  })

  it("the keypad types an amount a key at a time, takes + or - only first, and takes back the last key", () => {
    const keys: ReadonlyArray<KeypadKey> = ["+", "2", "0", "9", ".", "5", ".", "-"]
    const typed = keys.reduce(pressedKey, "")
    assert.strictEqual(typed, "+209.5")
    assert.strictEqual(pressedKey(typed, "back"), "+209.")
    assert.strictEqual(pressedKey("", "back"), "")
    assert.deepStrictEqual(assignedFrom(typed, current), Option.some(dollars(409.5)))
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

describe("covering overspending", () => {
  const groceries = CategoryId.make("01900000-0000-7000-8000-c00000000001")
  const gas = CategoryId.make("01900000-0000-7000-8000-c00000000002")
  const fun = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-c00000000003") }

  const shortfalls = [
    { categoryId: groceries, short: dollars(30) },
    { categoryId: gas, short: dollars(20) }
  ]

  const amounts = (has: number) => coverMoves(shortfalls, fun, dollars(has)).map((move) => move.amount)

  it("a source gives what it has, filling each overspent category in order, and no more than is short", () => {
    assert.deepStrictEqual(amounts(100), [dollars(30), dollars(20)])
    assert.deepStrictEqual(amounts(40), [dollars(30), dollars(10)])
    assert.deepStrictEqual(amounts(20), [dollars(20)])
    assert.deepStrictEqual(amounts(0), [])
    assert.deepStrictEqual(amounts(-5), [])
    assert.deepStrictEqual(coverMoves(shortfalls, fun, dollars(40))[1], {
      from: fun,
      to: { _tag: "Category", categoryId: gas },
      amount: dollars(10)
    })
  })

  it("what is short adds up across the categories", () => {
    assert.strictEqual(shortTotal(shortfalls), dollars(50))
    assert.strictEqual(shortTotal([]), dollars(0))
  })
})

const line = (month: string, categoryId: CategoryId, assigned: number, available: number) => ({
  month: Month.make(month),
  categoryId,
  assigned: dollars(assigned),
  available: dollars(available)
})

describe("money held in later months", () => {
  const insurance = CategoryId.make("01900000-0000-7000-8000-c00000000011")
  const fun = CategoryId.make("01900000-0000-7000-8000-c00000000012")
  const takeout = CategoryId.make("01900000-0000-7000-8000-c00000000013")

  it("is what each month assigned, no more than the category keeps from then on", () => {
    const held = heldAhead([
      line("2026-12", fun, 200, 200),
      line("2026-12", takeout, 0, 0),
      line("2027-01", fun, 0, 150),
      line("2027-03", insurance, 900, 900),
      line("2027-03", takeout, 40, -10)
    ])

    assert.deepStrictEqual(held, [
      { month: Month.make("2026-12"), categoryId: fun, has: dollars(150) },
      { month: Month.make("2027-03"), categoryId: insurance, has: dollars(900) }
    ])
    assert.deepStrictEqual(heldAhead([]), [])
  })
})
