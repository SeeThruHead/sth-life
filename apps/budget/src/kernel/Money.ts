import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"

export const Milliunits = Schema.Int.pipe(Schema.brand("Milliunits"), Private.amount)

export type Milliunits = typeof Milliunits.Type

export const milliunits = (amount: number): Milliunits => Milliunits.make(Math.round(amount))

export const dollars = (amount: number): Milliunits => milliunits(amount * 1000)
