import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"

export const BudgetName = Schema.String.check(
  Schema.isNonEmpty({ message: "Name the budget" }),
  Schema.isMaxLength(50, { message: "Use 50 characters or fewer" })
).pipe(Schema.brand("BudgetName"), Private.name)
export type BudgetName = typeof BudgetName.Type

export const Currency = Schema.String.check(
  Schema.isPattern(/^[A-Z]{3}$/, { message: "Use a three-letter currency code like CAD" })
).pipe(Schema.brand("Currency"))
export type Currency = typeof Currency.Type

export const Position = Schema.Finite.pipe(Schema.brand("Position"))
export type Position = typeof Position.Type
