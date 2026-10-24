import { describe, expect, it } from "vitest"
import { Exit, Option, Schema } from "effect"
import { MoneyInput } from "./Money.ts"

const decode = Schema.decodeExit(MoneyInput)

const messageOf = (text: string): string =>
  Exit.match(decode(text), { onSuccess: () => "", onFailure: (cause) => String(cause) })

describe("money typed by a person", () => {
  it("reads dollars with or without a sign, commas and cents, into cents", () => {
    expect(
      ["1,140", "$1,140", " 152.50 ", "152.5", "0", "2203.10", "12749"].map((text) =>
        Option.getOrElse(Schema.decodeOption(MoneyInput)(text), () => -1)
      )
    ).toEqual([114000, 114000, 15250, 15250, 0, 220310, 1274900])
  })

  it("says what to type when it can't read the amount", () => {
    expect(messageOf("")).toContain("Enter an amount")
    expect(messageOf("12.345")).toContain("Enter an amount like 1,140 or 152.50")
    expect(messageOf("1,14")).toContain("Enter an amount like 1,140 or 152.50")
    expect(messageOf("lots")).toContain("Enter an amount like 1,140 or 152.50")
  })

  it("shows cents back as dollars", () => {
    expect(Schema.encodeSync(MoneyInput)(Schema.decodeSync(MoneyInput)("1,140"))).toBe("1140.00")
  })
})
