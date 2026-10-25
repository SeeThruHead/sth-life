import { Schema, SchemaTransformation } from "effect"
import { Milliunits } from "./Money.ts"

const MoneyText = Schema.String.check(
  Schema.isNonEmpty({ message: "Enter an amount" }),
  Schema.isPattern(/^\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/, { message: "Enter an amount like 1,140 or 152.50" })
)

export const MoneyInput = Schema.Trim.pipe(
  Schema.decodeTo(MoneyText),
  Schema.decodeTo(
    Milliunits,
    SchemaTransformation.transform({
      decode: (text: string) => Math.round(Number(text.replaceAll("$", "").replaceAll(",", "")) * 1000),
      encode: (amount: number) => (amount / 1000).toFixed(2)
    })
  )
)

const SignedMoneyText = Schema.String.check(
  Schema.isNonEmpty({ message: "Enter an amount" }),
  Schema.isPattern(/^-?\$?(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/, { message: "Enter an amount like 1,140 or -152.50" })
)

export const SignedMoneyInput = Schema.Trim.pipe(
  Schema.decodeTo(SignedMoneyText),
  Schema.decodeTo(
    Milliunits,
    SchemaTransformation.transform({
      decode: (text: string) => Math.round(Number(text.replaceAll("$", "").replaceAll(",", "")) * 1000),
      encode: (amount: number) => (amount / 1000).toFixed(2)
    })
  )
)

export const moneyText = (amount: number): string => (amount / 1000).toFixed(2)
