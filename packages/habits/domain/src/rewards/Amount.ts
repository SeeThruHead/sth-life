import { Schema, SchemaTransformation } from "effect"
import { Cents } from "@sth-life/rewards-contract/Rewards.ts"

const DollarsText = Schema.String.check(
  Schema.isPattern(/^\$?\d+(\.\d{1,2})?$/, { message: "Write an amount in dollars, like 100 or 25.50" })
)

export const AmountInput = Schema.Trim.pipe(
  Schema.decodeTo(DollarsText),
  Schema.decodeTo(
    Cents,
    SchemaTransformation.transform({
      decode: (text: string) => Math.round(Number(text.replace("$", "")) * 100),
      encode: (cents: number) => dollarsOf(cents)
    })
  )
)

export const dollarsOf = (cents: number): string => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2))

export const money = (cents: number): string => `$${dollarsOf(cents)}`
