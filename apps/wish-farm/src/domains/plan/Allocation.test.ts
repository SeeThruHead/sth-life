import { describe, expect, it } from "vitest"
import { dollars } from "../../kernel/Money.ts"
import {
  TreatShare,
  borrowLimitStep,
  defaultAllocation,
  steppedBorrowLimit,
  steppedTreatShare,
  treatShareStep
} from "./Allocation.ts"

describe("how each payday is shared", () => {
  it("starts with 60% to treats and borrows up to $500 to finish one", () => {
    expect(defaultAllocation).toEqual({ treatShare: 60, borrowLimit: dollars(500) })
  })

  it("steps the treat share by 5%, from 0% to 100%", () => {
    expect(steppedTreatShare(defaultAllocation, treatShareStep).treatShare).toBe(65)
    expect(
      steppedTreatShare({ ...defaultAllocation, treatShare: TreatShare.make(100) }, treatShareStep).treatShare
    ).toBe(100)
    expect(
      steppedTreatShare({ ...defaultAllocation, treatShare: TreatShare.make(0) }, -treatShareStep).treatShare
    ).toBe(0)
  })

  it("steps the borrow limit by $50, from nothing to $5,000", () => {
    expect(steppedBorrowLimit(defaultAllocation, -borrowLimitStep).borrowLimit).toBe(dollars(450))
    expect(steppedBorrowLimit({ ...defaultAllocation, borrowLimit: dollars(0) }, -borrowLimitStep).borrowLimit).toBe(0)
    expect(steppedBorrowLimit({ ...defaultAllocation, borrowLimit: dollars(5000) }, borrowLimitStep).borrowLimit).toBe(
      dollars(5000)
    )
  })
})
