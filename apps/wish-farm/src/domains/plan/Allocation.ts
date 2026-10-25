import { Schema } from "effect"
import { Cents, dollars } from "../../kernel/Money.ts"

export const TreatShare = Schema.Int.check(
  Schema.isBetween({ minimum: 0, maximum: 100 }, { message: "Use a share from 0 to 100" })
).pipe(Schema.brand("TreatShare"))
export type TreatShare = typeof TreatShare.Type

export const Allocation = Schema.Struct({ treatShare: TreatShare, borrowLimit: Cents })
export type Allocation = typeof Allocation.Type

export const defaultAllocation: Allocation = { treatShare: TreatShare.make(60), borrowLimit: dollars(500) }
