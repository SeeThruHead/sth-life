import { Schema } from "effect"

export const Cents = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Cents"))
export type Cents = typeof Cents.Type

export const cents = (amount: number): Cents => Cents.make(Math.max(0, Math.round(amount)))

export const dollars = (amount: number): Cents => cents(amount * 100)
