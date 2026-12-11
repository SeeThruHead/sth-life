import { Schema, SchemaTransformation } from "effect"
import * as Private from "@sth-life/framework/Private.ts"

export const Cents = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Cents"), Private.amount)

export type Cents = typeof Cents.Type

export const cents = (amount: number): Cents => Cents.make(Math.max(0, Math.round(amount)))

export const dollars = (amount: number): Cents => cents(amount * 100)

export const SignedCents = Schema.Int.pipe(Schema.brand("SignedCents"), Private.amount)

export type SignedCents = typeof SignedCents.Type

export const signedCents = (amount: number): SignedCents => SignedCents.make(Math.round(amount))

export const signedDollars = (amount: number): SignedCents => signedCents(amount * 100)

const MoneyText = Schema.String.check(
  Schema.isNonEmpty({ message: "Enter an amount" }),
  Schema.isPattern(/^\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/, { message: "Enter an amount like 1,140 or 152.50" })
)

export const MoneyInput = Schema.Trim.pipe(
  Schema.decodeTo(MoneyText),
  Schema.decodeTo(
    Cents,
    SchemaTransformation.transform({
      decode: (text: string) => Math.round(Number(text.replaceAll("$", "").replaceAll(",", "")) * 100),
      encode: (amount: number) => (amount / 100).toFixed(2)
    })
  )
)
