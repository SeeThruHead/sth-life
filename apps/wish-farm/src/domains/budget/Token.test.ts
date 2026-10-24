import { describe, expect, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import { BudgetTokenInput } from "./Token.ts"

describe("a budget token typed by a person", () => {
  it("is trimmed, and an empty one asks for the token", () => {
    expect(Schema.decodeOption(BudgetTokenInput)("  ynab-123 ")).toEqual(Option.some("ynab-123"))
    expect(Option.isNone(Schema.decodeOption(BudgetTokenInput)("   "))).toBe(true)
  })
})
