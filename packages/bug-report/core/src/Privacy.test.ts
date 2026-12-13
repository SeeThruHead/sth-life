import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import * as Privacy from "./Privacy.ts"

describe("privacy annotations", () => {
  it("sit on the schema, next to its brand, and are read back from its AST", () => {
    const Money = Schema.Int.pipe(Schema.brand("Money"), Privacy.amount)
    const HabitKind = Schema.Literals(["daily", "weekly"]).pipe(Privacy.public)

    assert.deepStrictEqual(Privacy.of(Money.ast), Option.some(Privacy.Privacy.cases.Private.make({ fake: "amount" })))
    assert.deepStrictEqual(Privacy.of(HabitKind.ast), Option.some(Privacy.Privacy.cases.Public.make({})))
  })

  it("survive a check added after them, and the latest annotation wins", () => {
    const Name = Schema.String.pipe(Privacy.public).check(Schema.isMaxLength(80))
    const Token = Schema.String.pipe(Privacy.text, Privacy.secret)

    assert.deepStrictEqual(Privacy.of(Name.ast), Option.some(Privacy.Privacy.cases.Public.make({})))
    assert.deepStrictEqual(Privacy.of(Token.ast), Option.some(Privacy.Privacy.cases.Secret.make({})))
  })

  it("are absent from a schema nobody annotated, which redaction then treats as private", () => {
    assert.isTrue(Option.isNone(Privacy.of(Schema.String.ast)))
    assert.isTrue(Option.isNone(Privacy.of(Schema.Int.check(Schema.isGreaterThan(0)).ast)))
  })
})
