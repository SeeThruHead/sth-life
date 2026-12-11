import { Schema } from "effect"
import { Cents, dollars } from "../../kernel/Money.ts"

export const TreatShare = Schema.Int.check(
  Schema.isBetween({ minimum: 0, maximum: 100 }, { message: "Use a share from 0 to 100" })
).pipe(Schema.brand("TreatShare"))

export type TreatShare = typeof TreatShare.Type

export const Allocation = Schema.Struct({ treatShare: TreatShare, borrowLimit: Cents })

export type Allocation = typeof Allocation.Type

export const defaultAllocation: Allocation = { treatShare: TreatShare.make(60), borrowLimit: dollars(500) }

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const treatShareStep = 5

export const borrowLimitStep: number = dollars(50)

const mostBorrowed = dollars(5000)

export const steppedTreatShare = (allocation: Allocation, by: number): Allocation => ({
  ...allocation,
  treatShare: TreatShare.make(within(allocation.treatShare + by, 0, 100))
})

export const steppedBorrowLimit = (allocation: Allocation, by: number): Allocation => ({
  ...allocation,
  borrowLimit: Cents.make(within(allocation.borrowLimit + by, 0, mostBorrowed))
})
