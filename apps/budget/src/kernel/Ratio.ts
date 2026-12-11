import { Schema } from "effect"

export const Ratio = Schema.Finite.pipe(Schema.brand("Ratio"))

export type Ratio = typeof Ratio.Type

export const Share = Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 })).pipe(Schema.brand("Share"))

export type Share = typeof Share.Type

export const ratioOf = (part: number, whole: number): Ratio | null => (whole === 0 ? null : Ratio.make(part / whole))

export const shareOf = (part: number, whole: number): Share =>
  Share.make(whole <= 0 ? 0 : Math.min(Math.max(part / whole, 0), 1))
